import { Ajv } from 'ajv'
import addFormats from 'ajv-formats'
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tokenAuthenticator } from '../../src/api/token-auth.ts'
import { buildApp } from '../../src/app.ts'
import { auditLog, notifications, proposals } from '../../src/db/schema.ts'
import type { Proposal } from '../../src/service/proposals.ts'
import { createServices, type Services } from '../../src/service/services.ts'
import type { Task, TaskInput } from '../../src/service/tasks.ts'
import { as, seedAccount, testAuthenticator } from '../helpers/accounts.ts'
import { createTestDatabase, type TestDatabase } from '../helpers/database.ts'
import { connectMcp, type McpClient } from '../helpers/mcp.ts'
import { grantRole, seedProject } from '../helpers/projects.ts'

// Following proposals, checking one before it is made, and the schema of its input, through the
// MCP server (SC-141: FR-230; SC-142: FR-231, FR-232) against a real PostgreSQL, each test in a
// fresh test deployment. An MCP client connects as an AI agent would, with the access token of the
// account the test case names; what a test case sets up "as" someone is done through the REST API,
// in the UI's channel or, for creating a proposal, the REST API's.

type Account = Awaited<ReturnType<typeof seedAccount>>
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface Listed {
  proposals: { id: string; status: string }[]
}
interface Detail {
  proposal: { id: string; status: string; approvals: unknown[] }
  preview: {
    differences: {
      taskId: string
      before: { description: string }
      after: { description: string }
    }[]
  } | null
  previewRefusal: string | null
  conflicts: { changeId: string; taskId: string; reason: string; inputs: string[] }[]
}
interface Check {
  refusedGroups: { group: number; change: number; reason: string; together: boolean }[]
  differences: {
    taskId: string
    newTask: string | null
    before: { title: string } | null
    after: { title: string; status: string; plannedStart: string | null }
  }[]
  newRedFlags: unknown[]
}

describe('following and checking proposals through the MCP server', () => {
  let x: TestDatabase
  let services: Services
  let app: ReturnType<typeof buildApp>
  let url: string
  let clients: McpClient[]
  let root: Account
  let alice: Account
  let bob: Account
  let carol: Account
  let apollo: string

  beforeEach(async () => {
    x = await createTestDatabase()
    services = createServices(x.db)
    app = buildApp(
      {},
      { authenticators: [tokenAuthenticator(services.apiTokens), testAuthenticator], services },
    )
    url = await app.listen({ host: '127.0.0.1', port: 0 })
    clients = []
    root = await seedAccount(x.db, { username: 'root', systemAdmin: true })
    alice = await seedAccount(x.db, { username: 'alice' })
    bob = await seedAccount(x.db, { username: 'bob' })
    carol = await seedAccount(x.db, { username: 'carol' })
    apollo = await seedProject(x.db, alice, 'Apollo')
  })

  afterEach(async () => {
    for (const client of clients) await client.close()
    await app?.close()
    await x?.drop()
  })

  /** An MCP client connected with an access token of `who`. */
  const mcpAs = async (who: Account) => {
    const { secret } = await services.apiTokens.createToken(
      { accountId: who.id, channel: 'ui' },
      {},
    )
    const client = await connectMcp(url, secret)
    clients.push(client)
    return client
  }

  /** A request in the app, as `who`, through `channel`, the UI's unless given. */
  const ok = async <T>(
    who: Account,
    method: Method,
    path: string,
    payload?: object,
    channel: 'ui' | 'rest-api' = 'ui',
  ) => {
    const response = await app.inject({
      method,
      url: `/api${path}`,
      headers: as(who, channel),
      ...(payload === undefined ? {} : { payload }),
    })
    if (response.statusCode >= 300) throw new Error(`${method} ${path}: ${response.body}`)
    return response.json<T>()
  }

  const task = async (fields: TaskInput) =>
    ok<Task>(alice, 'POST', `/projects/${apollo}/tasks`, fields)

  const update = (taskId: string, fields: Record<string, unknown>) => ({
    kind: 'update-task',
    task: { taskId },
    fields,
  })

  /** Creates a proposal of one group of `changes` through the REST API, as `who`. */
  const proposeByRest = (who: Account, changes: object[]) =>
    ok<Proposal>(who, 'POST', '/proposals', { groups: [{ changes }] }, 'rest-api')

  it('TC-307: the MCP server lists and reads proposals with their status, preview and conflicts', async () => {
    await grantRole(x.db, bob, apollo, 'read-write')
    const t = await task({ title: 'T', description: 'old' })
    const agent = await mcpAs(alice)
    const created = await agent.call<Proposal>('create_proposal', {
      groups: [{ changes: [update(t.id, { description: 'new' })] }],
    })
    expect(created.isError).toBe(false)
    const p1 = created.json
    const p2 = await proposeByRest(bob, [update(t.id, { title: 'T2' })])
    const p3 = await proposeByRest(alice, [update(t.id, { description: 'other' })])
    await ok(bob, 'POST', `/proposals/${p3.id}/rejection`, {})

    // Step 1: alice's own proposals: P1, waiting, and P3, rejected; not bob's P2.
    const own = await agent.call<Listed>('list_proposals')
    expect(own.json.proposals.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: p1.id, status: 'waiting' },
      { id: p3.id, status: 'rejected' },
    ])

    // Step 2: Apollo's proposals that wait for review: P1 and P2, not P3.
    const waiting = await agent.call<Listed>('list_proposals', {
      projectId: apollo,
      status: ['waiting'],
    })
    expect(waiting.json.proposals.map(({ id }) => id)).toEqual([p1.id, p2.id])

    // Step 3: P1, waiting, with no approval, a preview changing T's description, no conflict.
    const read = await agent.call<Detail>('read_proposal', { proposalId: p1.id })
    expect(read.isError).toBe(false)
    expect(read.json.proposal).toMatchObject({ id: p1.id, status: 'waiting', approvals: [] })
    expect(read.json.previewRefusal).toBeNull()
    expect(read.json.preview?.differences).toEqual([
      expect.objectContaining({
        taskId: t.id,
        before: expect.objectContaining({ description: 'old' }),
        after: expect.objectContaining({ description: 'new' }),
      }),
    ])
    expect(read.json.conflicts).toEqual([])

    // Step 4: bob edits T's description directly.
    await ok(bob, 'PATCH', `/tasks/${t.id}`, { description: "bob's" })

    // Step 5: P1 now has one conflict: its change of T, whose description someone else edited.
    const again = await agent.call<Detail>('read_proposal', { proposalId: p1.id })
    const [group] = p1.groups
    expect(again.json.conflicts).toEqual([
      {
        groupId: group?.id,
        changeId: group?.changes[0]?.id,
        taskId: t.id,
        reason: 'edited',
        inputs: ['description'],
      },
    ])

    // Step 6: carol, with no role in Apollo, is told it is not visible to her, and learns nothing.
    const refused = await (await mcpAs(carol)).call('read_proposal', { proposalId: p1.id })
    expect(refused.isError).toBe(true)
    expect(refused.json).toMatchObject({ statusCode: 403, error: 'Not Visible' })
    expect(JSON.stringify(refused.json)).not.toContain('new')

    // Reading changed nothing.
    expect(await ok<Task>(alice, 'GET', `/tasks/${t.id}`)).toMatchObject({ description: "bob's" })
    const statuses = await Promise.all(
      [p1, p2, p3].map(
        async (p) => (await ok<Proposal>(alice, 'GET', `/proposals/${p.id}`)).status,
      ),
    )
    expect(statuses).toEqual(['waiting', 'waiting', 'rejected'])
  })

  it('TC-308: checking a proposal names every refused group, previews the rest, and stores nothing', async () => {
    await ok(root, 'PATCH', '/calendar', { weekendDays: ['saturday', 'sunday'] })
    await grantRole(x.db, bob, apollo, 'read-only')
    const t = await task({ title: 'T', plannedStart: '2027-03-01', durationWorkingDays: 1 })
    const u = await task({ title: 'U' })
    const agent = await mcpAs(alice)
    const reader = await mcpAs(bob)
    const auditBefore = await x.db.select().from(auditLog)
    const groups = [
      { changes: [update(t.id, { plannedStart: '2027-03-06' })] },
      { changes: [update(u.id, { title: 'U2' })] },
      {
        changes: [
          {
            kind: 'create-task',
            key: 'new',
            projectId: apollo,
            fields: { title: 'New', plannedStart: '2027-03-08', durationWorkingDays: 1 },
          },
        ],
      },
      {
        changes: [
          { kind: 'cancel-task', task: { taskId: u.id } },
          { kind: 'set-status', task: { taskId: u.id }, status: 'in-progress' },
        ],
      },
    ]

    // Step 1: groups 1 and 4 would be refused, each by its change and why; the rest previewed.
    const checked = await agent.call<Check>('check_proposal', { groups })
    expect(checked.isError).toBe(false)
    expect(checked.json.refusedGroups).toEqual([
      { group: 1, change: 1, reason: expect.stringContaining('2027-03-06'), together: false },
      {
        group: 4,
        change: 2,
        reason: 'The status of a cancelled task cannot be set',
        together: false,
      },
    ])
    expect(checked.json.refusedGroups[0]?.reason).toContain('non-working day')
    const differences = checked.json.differences
    expect(differences.find((d) => d.taskId === u.id)).toMatchObject({
      before: { title: 'U' },
      after: { title: 'U2', status: 'not-started' },
    })
    expect(differences.find((d) => d.newTask === 'new')).toMatchObject({
      before: null,
      after: { title: 'New', plannedStart: '2027-03-08' },
    })
    // T does not change in the preview, and U is not cancelled in it.
    expect(differences.find((d) => d.taskId === t.id)).toBeUndefined()
    expect(differences).toHaveLength(2)

    // Step 2: bob, read-only in Apollo, is refused as creating the proposal would refuse him.
    const refused = await reader.call('check_proposal', { groups: [groups[1]] })
    expect(refused.isError).toBe(true)
    expect(refused.json).toMatchObject({
      statusCode: 403,
      message:
        "Only the project's read-write members and admins can create a proposal that changes it",
    })

    // Step 3: nothing is stored.
    expect(await x.db.select().from(proposals)).toEqual([])
    expect(await ok<Task>(alice, 'GET', `/tasks/${t.id}`)).toMatchObject({
      plannedStart: '2027-03-01',
    })
    expect(await ok<Task>(alice, 'GET', `/tasks/${u.id}`)).toMatchObject({
      title: 'U',
      status: 'not-started',
    })
    expect(await ok<Task[]>(alice, 'GET', `/projects/${apollo}/tasks`)).toHaveLength(2)
    expect(await x.db.select().from(auditLog)).toEqual(auditBefore)
    expect(await x.db.select().from(notifications)).toEqual([])
  })

  it('refuses a group that would go through alone but not together with the groups before it', async () => {
    const a = await task({ title: 'A' })
    const b = await task({ title: 'B' })
    const agent = await mcpAs(alice)
    const block = (taskId: string, blocker: string) => ({
      changes: [{ kind: 'add-blocker', task: { taskId }, blocker: { taskId: blocker } }],
    })

    // Each alone may be made; together they would make A and B block each other.
    const checked = await agent.call<Check>('check_proposal', {
      groups: [block(a.id, b.id), block(b.id, a.id)],
    })
    expect(checked.json.refusedGroups).toEqual([
      { group: 2, change: 1, reason: expect.any(String), together: true },
    ])
    expect(await x.db.select().from(proposals)).toEqual([])
  })

  it("TC-309: the MCP server's proposal schema accepts every kind of change, and rejects a malformed one", async () => {
    const offered = await (await mcpAs(alice)).inputSchemas()
    const schemas = ['create_proposal', 'check_proposal'].map((name) => offered.get(name))
    const id = () => randomUUID()
    const named = { taskId: id() }
    const wellFormed = {
      title: 'Every kind',
      groups: [
        {
          changes: [
            { kind: 'create-task', key: 'n', projectId: id(), fields: { title: 'N' } },
            {
              kind: 'update-task',
              task: named,
              fields: { plannedStart: '2027-03-01', assignees: [id()] },
            },
            { kind: 'set-parent', task: { newTask: 'n' }, parent: named },
            { kind: 'add-blocker', task: named, blocker: { taskId: id() } },
            { kind: 'remove-blocker', task: named, blocker: { taskId: id() } },
            { kind: 'set-status', task: named, status: 'done' },
            { kind: 'cancel-task', task: { taskId: id() } },
            { kind: 'assign-repository', task: named, repositoryId: id() },
            { kind: 'link-task', task: named, linkedTask: { taskId: id() } },
            { kind: 'unlink-task', task: named },
          ],
        },
      ],
    }
    const malformed = [
      { groups: [{ changes: [{ kind: 'set-status', task: named }] }] },
      {
        groups: [
          {
            changes: [{ kind: 'update-task', task: named, fields: { actualStart: '2027-03-01' } }],
          },
        ],
      },
      { groups: [{ changes: [{ kind: 'move-task', task: named, plannedStart: '2027-03-01' }] }] },
      { groups: [] },
      { groups: [{ changes: [] }] },
    ]
    for (const schema of schemas) {
      expect(schema).toBeDefined()
      const validator = new Ajv({ strict: false, allErrors: true })
      addFormats.default(validator)
      const validate = validator.compile(schema ?? {})
      // Step 2: the proposal of the well-formed group is accepted.
      expect({ valid: validate(wellFormed), errors: validate.errors }).toEqual({
        valid: true,
        errors: null,
      })
      // Step 3: each malformed proposal is rejected.
      for (const proposal of malformed) expect(validate(proposal)).toBe(false)
    }
  })
})
