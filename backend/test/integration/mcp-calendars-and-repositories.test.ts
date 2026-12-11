import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tokenAuthenticator } from '../../src/api/token-auth.ts'
import { buildApp } from '../../src/app.ts'
import { projectRepositoryRequests, repositories } from '../../src/db/schema.ts'
import type { CalendarRead } from '../../src/service/agent-calendars.ts'
import { createServices, type Services } from '../../src/service/services.ts'
import { as, seedAccount, testAuthenticator } from '../helpers/accounts.ts'
import { createTestDatabase, type TestDatabase } from '../helpers/database.ts'
import { connectMcp, type McpClient } from '../helpers/mcp.ts'
import { grantRole, seedProject } from '../helpers/projects.ts'

// The MCP server's reads of calendars and repositories (SC-140: FR-227, FR-228, FR-229) against a
// real PostgreSQL, each test in a fresh test deployment. An MCP client connects as an AI agent
// would, with the access token of the account the test case names; what a test case sets up "as"
// someone is done through the REST API in the UI's channel.

type Account = Awaited<ReturnType<typeof seedAccount>>
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

describe('the calendars and repositories an AI agent reads', () => {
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

  const tokenOf = async (who: Account) =>
    (await services.apiTokens.createToken({ accountId: who.id, channel: 'ui' }, {})).secret

  /** An MCP client connected with an access token of `who`. */
  const mcpAs = async (who: Account) => {
    const client = await connectMcp(url, await tokenOf(who))
    clients.push(client)
    return client
  }

  /** A request in the app, as `who`, through the UI's channel. */
  const request = (who: Account, method: Method, path: string, payload?: object) =>
    app.inject({
      method,
      url: `/api${path}`,
      headers: as(who, 'ui'),
      ...(payload === undefined ? {} : { payload }),
    })

  const ok = async (who: Account, method: Method, path: string, payload?: object) => {
    const response = await request(who, method, path, payload)
    if (response.statusCode >= 300) throw new Error(`${method} ${path}: ${response.body}`)
    return response.json<unknown>()
  }

  it("TC-304: the MCP server reads the calendars of a project's people, and of no one else", async () => {
    await ok(root, 'PATCH', '/calendar', {
      weekendDays: ['saturday', 'sunday'],
      addHolidays: ['2027-03-15'],
    })
    await grantRole(x.db, bob, apollo, 'read-only')
    await ok(bob, 'PATCH', `/accounts/${bob.id}/calendar`, { addHolidays: ['2027-03-10'] })
    const absence = await services.calendars.recordAbsence(
      { accountId: bob.id, channel: 'ui' },
      bob.id,
      { from: '2027-03-20', to: '2027-03-22' },
    )
    await ok(carol, 'PATCH', `/accounts/${carol.id}/calendar`, { addHolidays: ['2027-03-11'] })
    const client = await mcpAs(alice)
    const bobsAbsence = { id: absence.id, from: '2027-03-20', to: '2027-03-22' }

    // Step 1: the calendars of the people of Apollo.
    const all = await client.call<CalendarRead>('read_calendars', { projectId: apollo })
    expect(all.isError).toBe(false)
    expect(all.json).toEqual({
      weekendDays: ['saturday', 'sunday'],
      holidays: ['2027-03-15'],
      calendars: [
        { accountId: alice.id, username: 'alice', holidays: [], absences: [] },
        { accountId: bob.id, username: 'bob', holidays: ['2027-03-10'], absences: [bobsAbsence] },
      ],
    })

    // Step 2: the same, from 2027-03-12 to 2027-03-31: bob has no day off in it.
    const range = await client.call<CalendarRead>('read_calendars', {
      projectId: apollo,
      from: '2027-03-12',
      to: '2027-03-31',
    })
    expect(range.json).toEqual({
      weekendDays: ['saturday', 'sunday'],
      holidays: ['2027-03-15'],
      calendars: [
        { accountId: alice.id, username: 'alice', holidays: [], absences: [] },
        { accountId: bob.id, username: 'bob', holidays: [], absences: [bobsAbsence] },
      ],
    })

    // Step 3: carol's, by username, is refused as forbidden.
    const refused = await client.call<{ statusCode: number }>('read_calendars', {
      usernames: ['carol'],
    })
    expect(refused.isError).toBe(true)
    expect(refused.json.statusCode).toBe(403)

    // No answer names carol's day off.
    for (const answer of [all, range, refused]) {
      expect(JSON.stringify(answer.json)).not.toContain('2027-03-11')
    }
    // Nothing in any calendar changes.
    expect(await ok(bob, 'GET', `/accounts/${bob.id}/calendar`)).toEqual({
      accountId: bob.id,
      holidays: ['2027-03-10'],
    })
  })

  it("TC-305: a person's calendar and absences are read by those who share a project with them, and by no one else", async () => {
    await grantRole(x.db, bob, apollo, 'read-only')
    await ok(alice, 'PATCH', `/accounts/${alice.id}/calendar`, { addHolidays: ['2027-03-10'] })
    await ok(alice, 'POST', `/accounts/${alice.id}/absences`, {
      from: '2027-03-20',
      to: '2027-03-22',
    })
    const byToken = async (who: Account, method: Method, path: string, payload?: object) =>
      app.inject({
        method,
        url: `/api${path}`,
        headers: { authorization: `Bearer ${await tokenOf(who)}` },
        ...(payload === undefined ? {} : { payload }),
      })

    // Step 1: bob, who can read Apollo, reads alice's calendar and absences.
    const calendar = await byToken(bob, 'GET', `/accounts/${alice.id}/calendar`)
    expect(calendar.statusCode).toBe(200)
    expect(calendar.json()).toEqual({ accountId: alice.id, holidays: ['2027-03-10'] })
    const absences = await byToken(bob, 'GET', `/accounts/${alice.id}/absences`)
    expect(absences.statusCode).toBe(200)
    expect(absences.json()).toMatchObject([
      { accountId: alice.id, from: '2027-03-20', to: '2027-03-22' },
    ])

    // Step 2: carol, who shares no project with alice, is refused both, learning no date.
    for (const path of ['calendar', 'absences']) {
      const refused = await byToken(carol, 'GET', `/accounts/${alice.id}/${path}`)
      expect(refused.statusCode).toBe(403)
      expect(refused.body).not.toContain('2027-03')
    }

    // Step 3: bob cannot change alice's calendar.
    const change = await byToken(bob, 'PATCH', `/accounts/${alice.id}/calendar`, {
      addHolidays: ['2027-03-11'],
    })
    expect(change.statusCode).toBe(403)
    expect(await ok(alice, 'GET', `/accounts/${alice.id}/calendar`)).toEqual({
      accountId: alice.id,
      holidays: ['2027-03-10'],
    })
  })

  it('TC-306: the MCP server lists the repositories a project pulls issues from', async () => {
    const [widgets, gadgets] = await x.db
      .insert(repositories)
      .values([
        { githubId: 101, owner: 'acme', name: 'widgets', registeredBy: root.id },
        { githubId: 102, owner: 'acme', name: 'gadgets', registeredBy: root.id },
      ])
      .returning({ id: repositories.id })
    if (!widgets || !gadgets) throw new Error('no repositories')
    await x.db.insert(projectRepositoryRequests).values([
      {
        projectId: apollo,
        repositoryId: widgets.id,
        state: 'approved',
        requestedBy: alice.id,
        decidedBy: root.id,
        decidedAt: new Date(),
      },
      { projectId: apollo, repositoryId: gadgets.id, state: 'requested', requestedBy: alice.id },
    ])

    // Step 1: alice lists Apollo's repositories: acme/widgets alone.
    const listed = await (await mcpAs(alice)).call('list_repositories', { projectId: apollo })
    expect(listed).toEqual({
      isError: false,
      json: [{ id: widgets.id, githubId: 101, owner: 'acme', name: 'widgets' }],
    })

    // Step 2: carol, with no role in Apollo, is told it is not visible to her.
    const refused = await (
      await mcpAs(carol)
    ).call<{ statusCode: number; error: string }>('list_repositories', { projectId: apollo })
    expect(refused.isError).toBe(true)
    expect(refused.json).toMatchObject({ statusCode: 403, error: 'Not Visible' })
    expect(JSON.stringify(refused.json)).not.toContain('widgets')
  })
})
