import { and, eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tokenAuthenticator } from '../../src/api/token-auth.ts'
import { buildApp } from '../../src/app.ts'
import { auditLog, proposals } from '../../src/db/schema.ts'
import { createServices, type Services } from '../../src/service/services.ts'
import type { Task, TaskInput } from '../../src/service/tasks.ts'
import { as, seedAccount, testAuthenticator } from '../helpers/accounts.ts'
import { createTestDatabase, type TestDatabase } from '../helpers/database.ts'
import { connectMcp, type McpClient } from '../helpers/mcp.ts'
import { grantRole, seedProject } from '../helpers/projects.ts'

// Setting the status of one's own task through the MCP server, without a proposal (SC-144:
// FR-235, FR-068), against a real PostgreSQL, in a fresh test deployment. An MCP client connects
// as an AI agent would, with the access token of the account the test case names; what the test
// case sets up is done through the REST API in the UI's channel.

type Account = Awaited<ReturnType<typeof seedAccount>>

describe("setting one's own task's status through the MCP server", () => {
  let x: TestDatabase
  let services: Services
  let app: ReturnType<typeof buildApp>
  let url: string
  let clients: McpClient[]
  let alice: Account
  let bob: Account
  let dave: Account
  let erin: Account
  let apollo: string

  beforeEach(async () => {
    x = await createTestDatabase()
    services = createServices(x.db, { today: () => '2027-03-10' })
    app = buildApp(
      {},
      { authenticators: [tokenAuthenticator(services.apiTokens), testAuthenticator], services },
    )
    url = await app.listen({ host: '127.0.0.1', port: 0 })
    clients = []
    alice = await seedAccount(x.db, { username: 'alice' })
    bob = await seedAccount(x.db, { username: 'bob' })
    dave = await seedAccount(x.db, { username: 'dave' })
    erin = await seedAccount(x.db, { username: 'erin' })
    apollo = await seedProject(x.db, alice, 'Apollo')
  })

  afterEach(async () => {
    for (const client of clients) await client.close()
    await app?.close()
    await x?.drop()
  })

  const mcpAs = async (who: Account) => {
    const { secret } = await services.apiTokens.createToken(
      { accountId: who.id, channel: 'ui' },
      {},
    )
    const client = await connectMcp(url, secret)
    clients.push(client)
    return client
  }

  const ok = async <T>(
    who: Account,
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    payload?: object,
  ) => {
    const response = await app.inject({
      method,
      url: `/api${path}`,
      headers: as(who, 'ui'),
      ...(payload === undefined ? {} : { payload }),
    })
    if (response.statusCode >= 300) throw new Error(`${method} ${path}: ${response.body}`)
    return response.json<T>()
  }

  const task = (title: string, assignee: Account) =>
    ok<Task>(alice, 'POST', `/projects/${apollo}/tasks`, {
      title,
      assignees: [assignee.id],
    } satisfies TaskInput)

  const statusOf = async (t: Task) => (await ok<Task>(alice, 'GET', `/tasks/${t.id}`)).status

  /** The status changes the audit log records for the task, by actor and channel. */
  const statusEntries = async (t: Task) =>
    await x.db
      .select({ actor: auditLog.actorAccountId, channels: auditLog.channels })
      .from(auditLog)
      .where(and(eq(auditLog.subjectId, t.id), eq(auditLog.action, 'task.status-set')))

  it('TC-312: a person sets the status of their own task through the MCP server, and nothing more', async () => {
    await grantRole(x.db, bob, apollo, 'contributor')
    await grantRole(x.db, dave, apollo, 'read-write')
    await grantRole(x.db, erin, apollo, 'read-only')
    const a = await task('A', bob)
    const b = await task('B', dave)
    const c = await task('C', erin)
    const d = await task('D', bob)
    await ok(alice, 'PUT', `/tasks/${d.id}/status`, { status: 'done' })
    const e = await task('E', alice)
    const f = await task('F', alice)
    const agents = {
      alice: await mcpAs(alice),
      bob: await mcpAs(bob),
      dave: await mcpAs(dave),
      erin: await mcpAs(erin),
    }
    const set = (who: keyof typeof agents, t: Task, status: string) =>
      agents[who].call<{ statusCode: number; message: string }>('set_task_status', {
        taskId: t.id,
        status,
      })

    // Steps 1 to 3 succeed, each recorded as made by its caller through the MCP server.
    for (const [who, t, status] of [
      ['bob', a, 'in-progress'],
      ['dave', b, 'done'],
      ['alice', f, 'on-hold'],
    ] as const) {
      const answer = await set(who, t, status)
      expect(answer).toMatchObject({ isError: false, json: { status } })
      expect(await statusOf(t)).toBe(status)
    }
    expect(await statusEntries(a)).toEqual([{ actor: bob.id, channels: ['mcp'] }])
    expect(await statusEntries(b)).toEqual([{ actor: dave.id, channels: ['mcp'] }])
    expect(await statusEntries(f)).toEqual([{ actor: alice.id, channels: ['mcp'] }])
    const auditBefore = await x.db.select().from(auditLog)

    // Steps 4 to 8 are each refused, saying why.
    const refusals = [
      // 4: a task not assigned to dave.
      [await set('dave', e, 'in-progress'), 403],
      // 5: erin is read-only.
      [await set('erin', c, 'in-progress'), 403],
      // 6: reopening a done task.
      [await set('bob', d, 'in-progress'), 403],
      // 7: cancelling.
      [await set('bob', a, 'cancelled'), 400],
      // 8: back to not started.
      [await set('alice', f, 'not-started'), 400],
    ] as const
    for (const [answer, statusCode] of refusals) {
      expect(answer.isError).toBe(true)
      expect(answer.json.statusCode).toBe(statusCode)
      expect(answer.json.message).not.toBe('')
    }
    expect(refusals[0][0].json.message).toMatch(/assigned to/)

    // Nothing changed, no proposal was created, and nothing more was recorded.
    expect(await statusOf(e)).toBe('not-started')
    expect(await statusOf(c)).toBe('not-started')
    expect(await statusOf(d)).toBe('done')
    expect(await statusOf(a)).toBe('in-progress')
    expect(await statusOf(f)).toBe('on-hold')
    expect(await x.db.select().from(proposals)).toEqual([])
    expect(await x.db.select().from(auditLog)).toEqual(auditBefore)
  })
})
