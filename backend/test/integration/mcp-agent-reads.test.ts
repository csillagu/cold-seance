import { and, eq, sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tokenAuthenticator } from '../../src/api/token-auth.ts'
import { buildApp } from '../../src/app.ts'
import {
  auditLog,
  groupMembers,
  groupProjects,
  groups,
  proposals,
  repositories,
  tasks,
} from '../../src/db/schema.ts'
import { taskIssues } from '../../src/db/schema/github-issues.ts'
import type { Identity, Plan, TaskDetail, Work } from '../../src/service/agent-reads.ts'
import { createServices, type Services } from '../../src/service/services.ts'
import type { Task, TaskInput } from '../../src/service/tasks.ts'
import { as, seedAccount, testAuthenticator } from '../helpers/accounts.ts'
import { createTestDatabase, type TestDatabase } from '../helpers/database.ts'
import { connectMcp, type McpClient } from '../helpers/mcp.ts'
import { grantRole, seedProject } from '../helpers/projects.ts'

// The MCP server's lookups for an AI agent (SC-137: FR-220, FR-221; SC-138: FR-222, FR-223,
// FR-224; SC-139: FR-225, FR-226) against a real PostgreSQL, each test in a fresh test deployment
// with today fixed as 2027-03-10, a Wednesday. An MCP client connects as an AI agent would, with
// the access token of the account the test case names; what a test case sets up "as" someone is
// done through the REST API in the UI's channel.

type Account = Awaited<ReturnType<typeof seedAccount>>
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type People = { people: Record<string, string> }

const TODAY = '2027-03-10'

describe("the MCP server's lookups", () => {
  let x: TestDatabase
  let services: Services
  let app: ReturnType<typeof buildApp>
  let url: string
  let clients: McpClient[]
  let root: Account
  let alice: Account
  let bob: Account
  let apollo: string

  beforeEach(async () => {
    x = await createTestDatabase()
    services = createServices(x.db, { today: () => TODAY })
    app = buildApp(
      {},
      { authenticators: [tokenAuthenticator(services.apiTokens), testAuthenticator], services },
    )
    url = await app.listen({ host: '127.0.0.1', port: 0 })
    clients = []
    root = await seedAccount(x.db, { username: 'root', systemAdmin: true })
    alice = await seedAccount(x.db, { username: 'alice' })
    bob = await seedAccount(x.db, { username: 'bob' })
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

  /** A request in the app, as `who`, through the UI's channel. */
  const ok = async <T>(who: Account, method: Method, path: string, payload?: object) => {
    const response = await app.inject({
      method,
      url: `/api${path}`,
      headers: as(who, 'ui'),
      ...(payload === undefined ? {} : { payload }),
    })
    if (response.statusCode >= 300) throw new Error(`${method} ${path}: ${response.body}`)
    return response.json<T>()
  }

  const task = async (fields: TaskInput, projectId = apollo, who: Account = alice) =>
    ok<Task>(who, 'POST', `/projects/${projectId}/tasks`, fields)

  const setStatus = (who: Account, taskId: string, status: string) =>
    ok(who, 'PUT', `/tasks/${taskId}/status`, { status })

  const block = (who: Account, taskId: string, blockerId: string) =>
    ok(who, 'POST', `/tasks/${taskId}/blocked-by`, { blockerId })

  /** Links the task to issue `number` of the repository `owner`/`name`, as the issue creator does. */
  let n = 0
  const linkIssue = async (taskId: string, owner: string, name: string, number: number) => {
    let [repo] = await x.db
      .select({ id: repositories.id })
      .from(repositories)
      .where(sqlName(owner, name))
    if (!repo) {
      ;[repo] = await x.db
        .insert(repositories)
        .values({ githubId: 5_000 + ++n, owner, name, registeredBy: alice.id })
        .returning({ id: repositories.id })
    }
    if (!repo) throw new Error('no repository')
    await x.db.update(tasks).set({ repositoryId: repo.id }).where(eqId(taskId))
    await x.db
      .insert(taskIssues)
      .values({ taskId, repositoryId: repo.id, number, githubId: 6_000 + ++n })
    return repo.id
  }

  /** The audit log, without the access tokens the tests create for the MCP clients. */
  const planAudit = async () =>
    (await x.db.select().from(auditLog)).filter((entry) => entry.subjectType !== 'api-token')

  const titles = (list: readonly { title: string }[]) => list.map((t) => t.title)

  it('TC-297: the MCP server tells the caller their account, their roles and where they can propose', async () => {
    const borealis = await seedProject(x.db, bob, 'Borealis')
    await seedProject(x.db, bob, 'Cosmos')
    const [readers] = await x.db
      .insert(groups)
      .values({ name: 'Readers', createdBy: bob.id })
      .returning({ id: groups.id })
    if (!readers) throw new Error('no group')
    await x.db
      .insert(groupMembers)
      .values({ groupId: readers.id, accountId: alice.id, role: 'read-only' })
    await x.db.insert(groupProjects).values({ groupId: readers.id, projectId: borealis })
    const before = await planAudit()

    // Step 1: through the MCP server, with alice's token, ask who the caller is.
    const answer = await (await mcpAs(alice)).call<Identity>('whoami')

    expect(answer).toEqual({
      isError: false,
      json: {
        account: { id: alice.id, username: 'alice', systemAdmin: false },
        projects: [
          { id: apollo, name: 'Apollo', role: 'admin', canPropose: true },
          { id: borealis, name: 'Borealis', role: 'read-only', canPropose: false },
        ],
      },
    })
    expect(await planAudit()).toEqual(before)
  })

  it('TC-298: an MCP answer gives the username of each person it names, and of no one else', async () => {
    const carol = await seedAccount(x.db, { username: 'carol' })
    const dave = await seedAccount(x.db, { username: 'dave' })
    for (const who of [bob, carol, dave]) await grantRole(x.db, who, apollo, 'read-write')
    const a = await task({
      title: 'A',
      eligibility: { any: [bob.id, carol.id] },
      assignees: [bob.id],
    })
    const client = await mcpAs(alice)

    // Step 1: through the MCP server, with alice's token, read Apollo's plan.
    const plan = await client.call<Plan & People>('read_plan', { projectId: apollo })
    // Step 2: through the MCP server, with alice's token, create a proposal that renames A.
    const proposed = await client.call<{ createdBy: string } & People>('create_proposal', {
      groups: [
        { changes: [{ kind: 'update-task', task: { taskId: a.id }, fields: { title: 'A2' } }] },
      ],
    })

    expect(plan.isError).toBe(false)
    expect(plan.json.people).toEqual({ [bob.id]: 'bob', [carol.id]: 'carol' })
    expect(proposed.isError).toBe(false)
    expect(proposed.json.people).toEqual({ [alice.id]: 'alice' })
    for (const answer of [plan, proposed]) {
      expect(JSON.stringify(answer.json)).not.toContain(dave.id)
      expect(JSON.stringify(answer.json)).not.toContain('dave')
    }
  })

  it("TC-299: a person's work is listed in four overlapping groups, only from projects the caller can read", async () => {
    // A calendar with no days off, so that each date below is a working day.
    await services.calendars.changeGlobalCalendar(
      { accountId: root.id, channel: 'ui' },
      { weekendDays: [] },
    )
    await grantRole(x.db, bob, apollo, 'read-write')
    const borealis = await seedProject(x.db, bob, 'Borealis')
    const bobs = (title: string, start?: string, finish?: string) =>
      task({
        title,
        assignees: [bob.id],
        ...(start === undefined ? {} : { plannedStart: start, plannedFinish: finish }),
      })
    const t1 = await bobs('T1', '2027-03-05', '2027-03-15')
    await setStatus(alice, t1.id, 'in-progress')
    await bobs('T2', '2027-03-08', '2027-03-13')
    const t3 = await bobs('T3', '2027-03-04', '2027-03-09')
    await setStatus(alice, t3.id, 'in-progress')
    await bobs('T4', '2027-03-13', '2027-03-14')
    await bobs('T5', '2027-03-20', '2027-03-21')
    const t6 = await bobs('T6')
    const t7 = await task({ title: 'T7', assignees: [alice.id] })
    await block(alice, t6.id, t7.id)
    await bobs('T8')
    const t9 = await bobs('T9', '2027-03-04', '2027-03-07')
    await setStatus(alice, t9.id, 'in-progress')
    await setStatus(alice, t9.id, 'done')
    const b1 = await task({ title: 'B1', assignees: [bob.id] }, borealis, bob)
    await setStatus(bob, b1.id, 'in-progress')
    const groupsOf = (work: Work) => ({
      overdue: titles(work.overdue),
      inProgress: titles(work.inProgress),
      startingSoon: titles(work.startingSoon),
      blocked: work.blocked.map((each) => [each.task.title, titles(each.blockers)]),
    })
    const expected = {
      overdue: ['T3', 'T2'],
      inProgress: ['T3', 'T1'],
      startingSoon: ['T4'],
      blocked: [['T6', ['T7']]],
    }
    const before = await planAudit()

    // Step 1: through the MCP server, with alice's token, list bob's work, with the default days.
    const one = await (await mcpAs(alice)).call<Work & People>('my_work', { username: 'bob' })
    // Step 2: the same, choosing 14 days for starting soon.
    const two = await (await mcpAs(alice)).call<Work>('my_work', { username: 'BOB', days: 14 })
    // Step 3: through the MCP server, with bob's token, list the caller's own work.
    const three = await (await mcpAs(bob)).call<Work>('my_work')

    expect(one.isError).toBe(false)
    expect(one.json).toMatchObject({
      person: { accountId: bob.id, username: 'bob' },
      today: TODAY,
      days: 7,
    })
    expect(groupsOf(one.json)).toEqual(expected)
    expect(one.json.people).toEqual({ [bob.id]: 'bob' })
    expect(groupsOf(two.json)).toEqual({ ...expected, startingSoon: ['T4', 'T5'] })
    expect(groupsOf(three.json)).toEqual({ ...expected, inProgress: ['T3', 'T1', 'B1'] })
    expect(JSON.stringify(one.json)).not.toContain(b1.id)
    expect(JSON.stringify(two.json)).not.toContain(b1.id)
    expect(await planAudit()).toEqual(before)
  })

  it('refuses a person no account has, and days that are not a whole number from 0 to 366', async () => {
    const client = await mcpAs(alice)
    const unknown = await client.call<{ statusCode: number }>('my_work', { username: 'nobody' })
    expect(unknown).toMatchObject({ isError: true, json: { statusCode: 404 } })
    const days = await client.call<{ statusCode: number }>('my_work', { days: 400 })
    expect(days).toMatchObject({ isError: true, json: { statusCode: 400 } })
  })

  it('TC-300: the MCP server reads a task with its relations and its GitHub issue', async () => {
    await grantRole(x.db, bob, apollo, 'read-only')
    const borealis = await seedProject(x.db, bob, 'Borealis')
    const p = await task({ title: 'P' })
    const a = await task({ title: 'A' })
    await ok(alice, 'PUT', `/tasks/${a.id}/parent`, { parentId: p.id })
    const repositoryId = await linkIssue(a.id, 'acme', 'widgets', 12)
    const a1 = await task({ title: 'A1' })
    await ok(alice, 'PUT', `/tasks/${a1.id}/parent`, { parentId: a.id })
    const b = await task({ title: 'B' })
    const c = await task({ title: 'C' })
    const m = await task(
      { title: 'M', milestone: { variant: 'fixed-date', date: '2027-03-12' } },
      borealis,
      bob,
    )
    await block(alice, a.id, b.id)
    // Alice cannot read Borealis, so bob, who can read both, makes A blocked by M.
    await grantRole(x.db, bob, apollo, 'read-write')
    await block(bob, a.id, m.id)
    await grantRole(x.db, bob, apollo, 'read-only')
    await block(alice, c.id, a.id)
    const ref = (t: Task) => ({
      id: t.id,
      projectId: t.projectId,
      title: t.title,
      status: t.status,
    })
    const before = await planAudit()

    // Step 1: through the MCP server, with bob's token, read A.
    const one = await (await mcpAs(bob)).call<TaskDetail>('read_task', { taskId: a.id })
    // Step 2: through the MCP server, with alice's token, read A.
    const two = await (await mcpAs(alice)).call<TaskDetail>('read_task', { taskId: a.id })

    const issue = { repositoryId, owner: 'acme', name: 'widgets', number: 12 }
    expect(one.isError).toBe(false)
    expect(one.json).toMatchObject({
      task: { id: a.id, title: 'A' },
      parent: ref(p),
      subtasks: [ref(a1)],
      blockedBy: [ref(b), ref(m)],
      blocks: [ref(c)],
      githubIssue: issue,
    })
    expect(two.json).toMatchObject({ ...one.json, blockedBy: [ref(b)] })
    expect(JSON.stringify(two.json)).not.toContain(borealis)
    expect(JSON.stringify(two.json)).not.toContain(m.id)
    expect(await planAudit()).toEqual(before)
  })

  it('TC-301: the task linked to a GitHub issue is found only by a caller who can read its project', async () => {
    const carol = await seedAccount(x.db, { username: 'carol' })
    const a = await task({ title: 'A' })
    await linkIssue(a.id, 'acme', 'widgets', 12)

    // Step 1: with alice's token, find the task of issue 12 of acme/widgets.
    const one = await (
      await mcpAs(alice)
    ).call<{ task: Task | null }>('find_task_by_issue', {
      owner: 'acme',
      repo: 'widgets',
      number: 12,
    })
    // Step 2: the same for issue 13.
    const two = await (
      await mcpAs(alice)
    ).call('find_task_by_issue', {
      owner: 'acme',
      repo: 'widgets',
      number: 13,
    })
    // Step 3: with carol's token, find the task of issue 12 of acme/widgets.
    const three = await (
      await mcpAs(carol)
    ).call('find_task_by_issue', {
      owner: 'acme',
      repo: 'widgets',
      number: 12,
    })

    expect(one.isError).toBe(false)
    expect(one.json.task).toMatchObject({ id: a.id, title: 'A', projectId: apollo })
    expect(two).toEqual({ isError: false, json: { task: null, people: {} } })
    expect(three).toEqual(two)
    expect(JSON.stringify(three.json)).not.toContain(apollo)
  })

  it('TC-302: the MCP plan read is narrowed by each filter, and opens a saved view across its projects', async () => {
    await grantRole(x.db, bob, apollo, 'read-write')
    const borealis = await seedProject(x.db, alice, 'Borealis')
    await grantRole(x.db, bob, borealis, 'read-write')
    const a1 = await task({
      title: 'A1',
      assignees: [alice.id],
      plannedStart: '2027-03-01',
      durationWorkingDays: 5,
    })
    await setStatus(alice, a1.id, 'in-progress')
    const a2 = await task({
      title: 'A2',
      assignees: [bob.id],
      plannedStart: '2027-03-08',
      durationWorkingDays: 5,
    })
    await block(alice, a2.id, a1.id)
    await task({ title: 'A3' })
    const b1 = await task({ title: 'B1', assignees: [alice.id] }, borealis)
    await setStatus(alice, b1.id, 'in-progress')
    const view = await ok<{ id: string }>(alice, 'POST', '/saved-views', {
      name: 'V',
      kind: 'kanban',
      keptIn: 'personal',
      projects: [apollo, borealis],
      filter: [{ field: 'status', operator: 'is', value: 'in-progress' }],
    })
    const client = await mcpAs(alice)
    const read = (args: Record<string, unknown>) => client.call<Plan>('read_plan', args)
    const kept = async (args: Record<string, unknown>) => {
      const answer = await read(args)
      if (answer.isError) throw new Error(`refused: ${JSON.stringify(answer.json)}`)
      const { tasks: shown, relations, links } = answer.json
      expect(relations.map((r) => r.taskId)).toEqual(shown.map((t) => t.id))
      expect(links.every((link) => shown.some((t) => t.id === link.taskId))).toBe(true)
      return answer.json
    }
    const before = await planAudit()

    const one = await kept({ projectId: apollo, assignee: 'me' })
    expect(titles(one.tasks)).toEqual(['A1'])
    expect(one.relations[0]?.blockedBy).toEqual([])
    const two = await kept({ projectId: apollo, assignee: 'bob' })
    expect(titles(two.tasks)).toEqual(['A2'])
    expect(two.relations[0]?.blockedBy).toEqual([{ id: a1.id, projectId: apollo }])
    expect(titles((await kept({ projectId: apollo, status: ['not-started'] })).tasks)).toEqual([
      'A2',
      'A3',
    ])
    expect(
      titles((await kept({ projectId: apollo, from: '2027-03-04', to: '2027-03-07' })).tasks),
    ).toEqual(['A1'])
    expect(titles((await kept({ projectId: apollo, unscheduled: true })).tasks)).toEqual(['A3'])
    expect(titles((await kept({ viewId: view.id })).tasks)).toEqual(['A1', 'B1'])
    expect(titles((await kept({ viewId: view.id, unscheduled: true })).tasks)).toEqual(['B1'])
    const both = await read({ projectId: apollo, viewId: view.id })
    expect(both).toMatchObject({ isError: true, json: { statusCode: 400 } })
    expect(JSON.stringify(both.json)).not.toContain(a1.id)

    expect(await planAudit()).toEqual(before)
    expect(await x.db.select().from(proposals)).toEqual([])
  })

  it('TC-303: a project search through the MCP server finds only readable projects whose name holds the text', async () => {
    const mission = await seedProject(x.db, alice, 'Mission apollonia')
    await seedProject(x.db, bob, 'Apollo secrets')
    await seedProject(x.db, bob, 'Borealis')

    // Step 1: through the MCP server, with alice's token, search projects for APOL.
    const found = await (await mcpAs(alice)).call('search_projects', { text: 'APOL' })

    expect(found).toEqual({
      isError: false,
      json: [
        { id: apollo, name: 'Apollo' },
        { id: mission, name: 'Mission apollonia' },
      ],
    })
  })
})

function sqlName(owner: string, name: string) {
  return and(
    sql`lower(${repositories.owner}) = lower(${owner})`,
    sql`lower(${repositories.name}) = lower(${name})`,
  )
}

function eqId(taskId: string) {
  return eq(tasks.id, taskId)
}
