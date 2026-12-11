import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tokenAuthenticator } from '../../src/api/token-auth.ts'
import { buildApp } from '../../src/app.ts'
import type { Proposal } from '../../src/service/proposals.ts'
import { createServices, type Services } from '../../src/service/services.ts'
import type { Task } from '../../src/service/tasks.ts'
import { as, seedAccount, testAuthenticator } from '../helpers/accounts.ts'
import { createTestDatabase, type TestDatabase } from '../helpers/database.ts'
import { connectMcp, type McpClient } from '../helpers/mcp.ts'
import { grantRole, seedProject } from '../helpers/projects.ts'

// A proposal's title, given when it is created and changed by a rename (SC-143: FR-233, FR-234),
// against a real PostgreSQL, each test in a fresh test deployment with a clock the test moves. An
// MCP client connects as an AI agent would, with the access token of the account the test case
// names. The UI's naming of a proposal (TC-310's step 5) is checked in the frontend's tests.

type Account = Awaited<ReturnType<typeof seedAccount>>
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

describe("a proposal's title", () => {
  let x: TestDatabase
  let services: Services
  let app: ReturnType<typeof buildApp>
  let url: string
  let clients: McpClient[]
  let clock: Date
  let alice: Account
  let bob: Account
  let carol: Account
  let apollo: string
  let borealis: string
  let t: Task
  let b: Task

  beforeEach(async () => {
    x = await createTestDatabase()
    clock = new Date('2027-03-10T09:00:00Z')
    services = createServices(x.db, { now: () => clock })
    app = buildApp(
      {},
      { authenticators: [tokenAuthenticator(services.apiTokens), testAuthenticator], services },
    )
    url = await app.listen({ host: '127.0.0.1', port: 0 })
    clients = []
    alice = await seedAccount(x.db, { username: 'alice' })
    bob = await seedAccount(x.db, { username: 'bob' })
    carol = await seedAccount(x.db, { username: 'carol' })
    apollo = await seedProject(x.db, alice, 'Apollo')
    borealis = await seedProject(x.db, alice, 'Borealis')
    t = await ok<Task>(alice, 'POST', `/projects/${apollo}/tasks`, { title: 'T' })
    b = await ok<Task>(alice, 'POST', `/projects/${borealis}/tasks`, { title: 'B' })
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
  const call = (
    who: Account,
    method: Method,
    path: string,
    payload?: object,
    channel: 'ui' | 'rest-api' = 'ui',
  ) =>
    app.inject({
      method,
      url: `/api${path}`,
      headers: as(who, channel),
      ...(payload === undefined ? {} : { payload }),
    })

  const ok = async <T>(
    who: Account,
    method: Method,
    path: string,
    payload?: object,
    channel: 'ui' | 'rest-api' = 'ui',
  ) => {
    const response = await call(who, method, path, payload, channel)
    if (response.statusCode >= 300) throw new Error(`${method} ${path}: ${response.body}`)
    return response.json<T>()
  }

  const retitle = (taskId: string, title: string) => ({
    kind: 'update-task',
    task: { taskId },
    fields: { title },
  })

  it("TC-310: a proposal's title is kept and answered, and an untitled one has none", async () => {
    const agent = await mcpAs(alice)

    // Step 1: through the REST API, a proposal titled "Move T".
    const first = await ok<Proposal>(
      alice,
      'POST',
      '/proposals',
      { title: 'Move T', groups: [{ changes: [retitle(t.id, 'T1')] }] },
      'rest-api',
    )
    // Step 2: through the MCP server, a proposal titled "Tidy up", a minute later.
    clock = new Date('2027-03-10T09:01:00Z')
    const second = await agent.call<Proposal>('create_proposal', {
      title: 'Tidy up',
      groups: [{ changes: [retitle(t.id, 'T2')] }],
    })
    // Step 3: through the MCP server, a proposal with no title, changing T and B.
    clock = new Date('2027-03-10T09:02:00Z')
    const third = await agent.call<Proposal>('create_proposal', {
      groups: [{ changes: [retitle(t.id, 'T3'), retitle(b.id, 'B3')] }],
    })
    expect(first.title).toBe('Move T')
    expect(second.json.title).toBe('Tidy up')
    expect(third.json.title).toBeNull()

    // Step 4: each read through the REST API and the MCP server answers its title.
    const expected = [
      [first.id, 'Move T'],
      [second.json.id, 'Tidy up'],
      [third.json.id, null],
    ] as const
    for (const [id, title] of expected) {
      expect((await ok<Proposal>(alice, 'GET', `/proposals/${id}`)).title).toBe(title)
      const read = await agent.call<{ proposal: Proposal }>('read_proposal', { proposalId: id })
      expect(read.json.proposal.title).toBe(title)
    }
    const listed = await agent.call<{ proposals: Proposal[] }>('list_proposals')
    expect(listed.json.proposals.map((each) => each.title)).toEqual(['Move T', 'Tidy up', null])
  })

  it('refuses a title that is blank or too long, storing nothing', async () => {
    for (const title of ['  ', 'x'.repeat(201), 7]) {
      const response = await call(
        alice,
        'POST',
        '/proposals',
        { title, groups: [{ changes: [retitle(t.id, 'T1')] }] },
        'rest-api',
      )
      expect(response.statusCode).toBe(400)
    }
    expect(await ok<Proposal[]>(alice, 'GET', `/projects/${apollo}/proposals`)).toEqual([])
  })

  it('TC-311: whoever may edit a proposal renames it through the MCP server and the REST API, as an edit', async () => {
    for (const project of [apollo, borealis]) {
      await grantRole(x.db, bob, project, 'read-write')
      await grantRole(x.db, carol, project, 'read-only')
    }
    const created = await (
      await mcpAs(alice)
    ).call<Proposal>('create_proposal', {
      title: 'Draft',
      groups: [{ changes: [retitle(t.id, 'T1'), retitle(b.id, 'B1')] }],
    })
    const p = created.json
    const { planVersion } = await ok<{ planVersion: string }>(
      alice,
      'GET',
      `/proposals/${p.id}/preview`,
    )
    await ok(alice, 'POST', `/proposals/${p.id}/approval`, { projectId: apollo, planVersion })

    // Step 1: P titled "Draft", Apollo's part approved.
    const before = await ok<Proposal>(alice, 'GET', `/proposals/${p.id}`)
    expect(before).toMatchObject({ title: 'Draft', approvals: [{ projectId: apollo }] })

    // Step 2: bob renames it to "Final" through the MCP server, an hour later.
    clock = new Date('2027-03-10T10:00:00Z')
    const bobsAgent = await mcpAs(bob)
    const renamed = await bobsAgent.call<Proposal>('rename_proposal', {
      proposalId: p.id,
      title: 'Final',
    })
    expect(renamed.isError).toBe(false)

    // Step 3: titled "Final", waiting, last edited at the rename, with no part approved.
    const after = await ok<Proposal>(alice, 'GET', `/proposals/${p.id}`)
    expect(after).toMatchObject({ title: 'Final', status: 'waiting', approvals: [] })
    expect(new Date(after.lastEditedAt).getTime()).toBeGreaterThan(
      new Date(before.lastEditedAt).getTime(),
    )
    expect(after.lastEditedAt).toBe('2027-03-10T10:00:00.000Z')

    // Step 4: carol, read-only, is refused through the REST API.
    const refused = await call(carol, 'PUT', `/proposals/${p.id}/title`, { title: 'Mine' })
    expect(refused.statusCode).toBe(403)
    expect((await ok<Proposal>(alice, 'GET', `/proposals/${p.id}`)).title).toBe('Final')

    // Step 5: bob removes the title through the REST API.
    const removed = await ok<Proposal>(bob, 'PUT', `/proposals/${p.id}/title`, { title: null })
    expect(removed.title).toBeNull()

    // Step 6: bob rejects P; renaming it then is refused as a conflict.
    await ok(bob, 'POST', `/proposals/${p.id}/rejection`, {})
    const late = await bobsAgent.call<{ statusCode: number; message: string }>('rename_proposal', {
      proposalId: p.id,
      title: 'Late',
    })
    expect(late.isError).toBe(true)
    expect(late.json).toMatchObject({ statusCode: 409, message: 'The proposal was rejected' })
    expect((await ok<Proposal>(alice, 'GET', `/proposals/${p.id}`)).title).toBeNull()

    // T and B keep their titles throughout.
    expect((await ok<Task>(alice, 'GET', `/tasks/${t.id}`)).title).toBe('T')
    expect((await ok<Task>(alice, 'GET', `/tasks/${b.id}`)).title).toBe('B')
  })
})
