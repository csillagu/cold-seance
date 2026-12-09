import { eq, sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { tokenAuthenticator } from '../../src/api/token-auth.ts'
import { buildApp } from '../../src/app.ts'
import { auditLog, redFlags, taskLinks, tasks } from '../../src/db/schema.ts'
import type { AuditEntry } from '../../src/service/audit.ts'
import type { Caller } from '../../src/service/caller.ts'
import { NOT_VISIBLE_MESSAGE, ServiceError } from '../../src/service/errors.ts'
import type { Proposal } from '../../src/service/proposals.ts'
import { createServices, type Services } from '../../src/service/services.ts'
import type { TaskLink } from '../../src/service/task-links.ts'
import type { Task, TaskInput } from '../../src/service/tasks.ts'
import { as, seedAccount, testAuthenticator } from '../helpers/accounts.ts'
import { createTestDatabase, type TestDatabase } from '../helpers/database.ts'
import { connectMcp, type McpClient } from '../helpers/mcp.ts'
import { grantRole, seedProject } from '../helpers/projects.ts'

// The task link module (SC-133: FR-217, FR-218, FR-219) and its proposal changes (SC-134: FR-205)
// against a real PostgreSQL: the rules through the service layer, then their test cases through
// the REST API and the MCP server. A fresh test deployment has a global calendar with Saturday and
// Sunday as the weekend and no company holidays, so a task starting on Monday 2027-03-01 with a
// duration of 5 working days finishes on 2027-03-05.

type Account = Awaited<ReturnType<typeof seedAccount>>
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

const by = (account: Account): Caller => ({ accountId: account.id, channel: 'ui' })

const WEEK = { plannedStart: '2027-03-01', durationWorkingDays: 5 } as const
const FIXED = { variant: 'fixed-date', date: '2027-03-12' } as const
const MISSING = '6f1c2a5e-0000-4000-8000-00000000dead'

async function refused(promise: Promise<unknown>, kind: ServiceError['kind'], message?: string) {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  if (!(error instanceof ServiceError)) {
    throw new Error(`expected a ServiceError, got ${String(error)}`)
  }
  expect(error).toMatchObject(message === undefined ? { kind } : { kind, message })
}

describe('the task link service', () => {
  let x: TestDatabase
  let services: Services
  let links: Services['taskLinks']
  let alice: Account
  let bob: Account
  let reader: Account
  let writer: Account
  let apollo: string
  let borealis: string
  let hidden: string

  beforeAll(async () => {
    x = await createTestDatabase()
    services = createServices(x.db)
    links = services.taskLinks
    alice = await seedAccount(x.db, { username: 'alice' })
    bob = await seedAccount(x.db, { username: 'bob' })
    reader = await seedAccount(x.db, { username: 'reader' })
    writer = await seedAccount(x.db, { username: 'writer' })
    apollo = await seedProject(x.db, alice, 'Apollo')
    borealis = await seedProject(x.db, bob, 'Borealis')
    hidden = await seedProject(x.db, bob, 'Hidden')
    await grantRole(x.db, alice, borealis, 'read-only')
    await grantRole(x.db, reader, apollo, 'read-only')
    await grantRole(x.db, writer, apollo, 'read-write')
  })

  afterAll(async () => {
    await x?.drop()
  })

  const make = async (project: string, task: TaskInput, owner: Account) =>
    (await services.tasks.createTask(by(owner), project, task)).id
  const inApollo = (title: string, extra: TaskInput = {}) =>
    make(apollo, { title, ...extra }, alice)
  const inBorealis = (title: string, extra: TaskInput = {}) =>
    make(borealis, { title, ...extra }, bob)
  const rowsOf = (taskId: string) =>
    x.db.select().from(taskLinks).where(eq(taskLinks.taskId, taskId))
  const linkEntries = async (taskId: string) =>
    (
      await x.db.select().from(auditLog).where(eq(auditLog.subjectId, taskId)).orderBy(auditLog.id)
    ).filter((entry) => entry.action.startsWith('task.link') || entry.action === 'task.unlinked')

  describe('link', () => {
    it('links two tasks of different projects, both ways, and answers the link', async () => {
      const a = await inApollo('A', WEEK)
      const b = await inBorealis('B', WEEK)
      const link = await links.link(by(alice), a, b)
      expect(link).toEqual({
        taskId: a,
        linkedTask: {
          id: b,
          projectId: borealis,
          title: 'B',
          status: 'not-started',
          plannedStart: '2027-03-01',
          plannedFinish: '2027-03-05',
        },
        red: false,
      })
      expect((await links.getLink(by(alice), b)).linkedTask?.id).toBe(a)
      expect(await rowsOf(a)).toMatchObject([{ linkedTaskId: b }])
      expect(await rowsOf(b)).toMatchObject([{ linkedTaskId: a }])
    })

    it('records the link in the audit log of the project it was made from, and no other', async () => {
      const a = await inApollo('A')
      const b = await inBorealis('B')
      await links.link(by(alice), a, b)
      expect(await linkEntries(a)).toMatchObject([
        {
          action: 'task.linked',
          projectId: apollo,
          details: { linkedTaskId: b, linkedProjectId: borealis },
        },
      ])
      expect(await linkEntries(b)).toEqual([])
    })

    it('refuses a task of the same project, a milestone on either side, and a task linked already', async () => {
      const a = await inApollo('A')
      const sibling = await inApollo('Sibling')
      const milestone = await inBorealis('M', { milestone: FIXED })
      const ownMilestone = await inApollo('Own M', { milestone: FIXED })
      const b = await inBorealis('B')
      const c = await inBorealis('C')
      await refused(
        links.link(by(alice), a, sibling),
        'invalid',
        'A task can be linked only to a task of another project',
      )
      await refused(links.link(by(alice), a, milestone), 'invalid', 'A milestone cannot be linked')
      await refused(
        links.link(by(alice), ownMilestone, b),
        'invalid',
        'A milestone cannot be linked',
      )
      await links.link(by(alice), a, b)
      await refused(
        links.link(by(alice), a, c),
        'conflict',
        'This task is already linked to a task; remove that link first',
      )
      const other = await inApollo('Other')
      await refused(
        links.link(by(alice), other, b),
        'conflict',
        'That task is already linked to a task',
      )
      expect(await rowsOf(c)).toEqual([])
      expect(await rowsOf(other)).toEqual([])
    })

    it('refuses a role that cannot edit the plan, and a caller who cannot read the other project', async () => {
      const a = await inApollo('A')
      const b = await inBorealis('B')
      const h = await make(hidden, { title: 'H' }, bob)
      await refused(links.link(by(reader), a, b), 'forbidden')
      // writer edits Apollo's plan but cannot read Borealis.
      await refused(links.link(by(writer), a, b), 'not-visible', NOT_VISIBLE_MESSAGE)
      await refused(links.link(by(alice), a, h), 'not-visible', NOT_VISIBLE_MESSAGE)
      await refused(links.link(by(bob), a, b), 'not-visible', NOT_VISIBLE_MESSAGE)
      await refused(links.link(by(alice), a, MISSING), 'not-found')
      await refused(links.link(by(alice), a, 'not an id'), 'not-found')
      expect(await rowsOf(a)).toEqual([])
      expect(await linkEntries(a)).toEqual([])
    })

    it('moves, schedules and changes nothing in either task', async () => {
      const a = await inApollo('A', { plannedStart: '2027-03-08', durationWorkingDays: 5 })
      const b = await inBorealis('B', WEEK)
      const before = await x.db.select().from(tasks).orderBy(tasks.id)
      await links.link(by(alice), a, b)
      expect(await x.db.select().from(tasks).orderBy(tasks.id)).toEqual(before)
    })
  })

  describe('unlink', () => {
    it('removes the link from either side, recording it in that side’s audit log alone', async () => {
      const a = await inApollo('A')
      const b = await inBorealis('B')
      await grantRole(x.db, bob, apollo, 'read-only')
      await links.link(by(alice), a, b)
      expect(await links.unlink(by(bob), b)).toEqual({ taskId: b, linkedTask: null, red: false })
      expect(await rowsOf(a)).toEqual([])
      expect(await rowsOf(b)).toEqual([])
      expect((await linkEntries(b)).map((entry) => [entry.action, entry.projectId])).toEqual([
        ['task.unlinked', borealis],
      ])
      expect((await linkEntries(a)).map((entry) => entry.action)).toEqual(['task.linked'])
      await refused(links.unlink(by(alice), a), 'not-found', 'The task is not linked')
    })

    it('refuses a role that cannot edit the plan, and a caller who cannot read the other project', async () => {
      const a = await inApollo('A')
      const h = await make(hidden, { title: 'H' }, bob)
      await grantRole(x.db, alice, hidden, 'read-only')
      await links.link(by(alice), a, h)
      await refused(links.unlink(by(reader), a), 'forbidden')
      await refused(links.unlink(by(writer), a), 'not-visible', NOT_VISIBLE_MESSAGE)
      expect(await rowsOf(a)).toHaveLength(1)
    })
  })

  describe('red', () => {
    const datesOf = (start: string | null) =>
      start === null ? {} : { plannedStart: start, durationWorkingDays: 5 }
    const red = async (aStart: string | null, bStart: string | null) => {
      const a = await inApollo('A', datesOf(aStart))
      const b = await inBorealis('B', datesOf(bStart))
      const link = await links.link(by(alice), a, b)
      const other = await links.getLink(by(alice), b)
      expect(other.red).toBe(link.red)
      return link.red
    }

    it('is red while the planned dates differ, a date against none included, and not while they agree', async () => {
      expect(await red('2027-03-01', '2027-03-01')).toBe(false)
      expect(await red('2027-03-01', '2027-03-08')).toBe(true)
      expect(await red('2027-03-01', null)).toBe(true)
      expect(await red(null, null)).toBe(false)
    })

    it('is red when only the finishes differ', async () => {
      const a = await inApollo('A', { plannedStart: '2027-03-01', durationWorkingDays: 5 })
      const b = await inBorealis('B', { plannedStart: '2027-03-01', durationWorkingDays: 4 })
      expect((await links.link(by(alice), a, b)).red).toBe(true)
    })

    it('is not red while either task is cancelled, and the link stays', async () => {
      const a = await inApollo('A', WEEK)
      const b = await inBorealis('B', { plannedStart: '2027-03-08', durationWorkingDays: 5 })
      expect((await links.link(by(alice), a, b)).red).toBe(true)
      await services.taskCancellation.cancel(by(bob), b)
      const link = await links.getLink(by(alice), a)
      expect(link.linkedTask?.status).toBe('cancelled')
      expect(link.red).toBe(false)
    })

    it('shows the link only to someone who can read both projects', async () => {
      const a = await inApollo('A', WEEK)
      const b = await inBorealis('B', { plannedStart: '2027-03-08', durationWorkingDays: 5 })
      await links.link(by(alice), a, b)
      expect(await links.getLink(by(writer), a)).toEqual({
        taskId: a,
        linkedTask: null,
        red: false,
      })
      expect((await links.listLinks(by(writer), apollo)).map((link) => link.taskId)).not.toContain(
        a,
      )
      expect((await links.listLinks(by(alice), apollo)).map((link) => link.taskId)).toContain(a)
      await refused(links.getLink(by(writer), b), 'not-visible')
    })

    it('raises no red flag and notifies no one', async () => {
      const flagsBefore = await x.db.select().from(redFlags)
      const a = await inApollo('A', WEEK)
      const b = await inBorealis('B', { plannedStart: '2027-03-08', durationWorkingDays: 5 })
      await links.link(by(alice), a, b)
      expect(await x.db.select().from(redFlags)).toEqual(flagsBefore)
    })
  })

  describe('listLinks', () => {
    it('answers the links of the project, in the order its tasks were created', async () => {
      const project = await seedProject(x.db, alice, 'Lists')
      const first = await make(project, { title: 'First' }, alice)
      const second = await make(project, { title: 'Second' }, alice)
      await make(project, { title: 'Unlinked' }, alice)
      const b1 = await inBorealis('B1')
      const b2 = await inBorealis('B2')
      await links.link(by(alice), second, b2)
      await links.link(by(alice), first, b1)
      expect((await links.listLinks(by(alice), project)).map((link) => link.taskId)).toEqual([
        first,
        second,
      ])
      await refused(links.listLinks(by(writer), project), 'not-visible')
    })
  })

  describe('the database', () => {
    it('holds a task in at most one link', async () => {
      const a = await inApollo('A')
      const b = await inBorealis('B')
      const c = await inBorealis('C')
      await links.link(by(alice), a, b)
      await expect(
        x.db.execute(sql`insert into task_links (task_id, linked_task_id) values (${c}, ${b})`),
      ).rejects.toMatchObject({ cause: { constraint: 'task_links_linked_task_id_key' } })
      await expect(
        x.db.execute(sql`insert into task_links (task_id, linked_task_id) values (${a}, ${c})`),
      ).rejects.toMatchObject({ cause: { constraint: 'task_links_pkey' } })
    })
  })
})

describe('test cases through the REST API and the MCP server', () => {
  let x: TestDatabase
  let services: Services
  let app: ReturnType<typeof buildApp>
  let url: string
  let clients: McpClient[]
  let root: Account
  let alice: Account
  let bob: Account
  let apollo: string
  let borealis: string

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
    apollo = await seedProject(x.db, alice, 'Apollo')
    borealis = await seedProject(x.db, bob, 'Borealis')
  })

  afterEach(async () => {
    for (const client of clients) await client.close()
    await app?.close()
    await x?.drop()
  })

  const call = (who: Account, method: Method, path: string, payload?: object) =>
    app.inject({
      method,
      url: `/api${path}`,
      headers: as(who, 'rest-api'),
      ...(payload === undefined ? {} : { payload }),
    })
  const ok = async <T>(who: Account, method: Method, path: string, payload?: object) => {
    const response = await call(who, method, path, payload)
    if (response.statusCode >= 300) throw new Error(`${method} ${path}: ${response.body}`)
    return response.json<T>()
  }
  const task = async (who: Account, projectId: string, fields: TaskInput) =>
    (await ok<Task>(who, 'POST', `/projects/${projectId}/tasks`, fields)).id
  const link = (who: Account, taskId: string, linkedTaskId: string) =>
    call(who, 'PUT', `/tasks/${taskId}/link`, { linkedTaskId })
  const unlink = (who: Account, taskId: string) => call(who, 'DELETE', `/tasks/${taskId}/link`)
  const linkOf = (who: Account, taskId: string) => ok<TaskLink>(who, 'GET', `/tasks/${taskId}/link`)
  const auditOf = async (projectId: string) =>
    (await ok<AuditEntry[]>(root, 'GET', `/audit-log?projectId=${projectId}`)).filter((entry) =>
      ['task.linked', 'task.unlinked'].includes(entry.action),
    )

  describe('TC-293: a task is linked to one task of another project, changing nothing there', () => {
    it('links A1 to B1, refuses the rest, leaves Borealis alone, and lets bob remove it', async () => {
      await grantRole(x.db, bob, apollo, 'read-only')
      await grantRole(x.db, alice, borealis, 'read-only')
      const a1 = await task(alice, apollo, { title: 'A1', ...WEEK })
      const a2 = await task(alice, apollo, { title: 'A2' })
      const a3 = await task(alice, apollo, { title: 'A3' })
      const b1 = await task(bob, borealis, { title: 'B1', ...WEEK })
      const b2 = await task(bob, borealis, { title: 'B2' })
      const m = await task(bob, borealis, { title: 'M', milestone: FIXED })
      const borealisBefore = await ok<Task[]>(bob, 'GET', `/projects/${borealis}/tasks`)

      // Step 1.
      expect((await link(alice, a1, b1)).statusCode).toBe(200)
      // Step 2.
      expect((await linkOf(bob, b1)).linkedTask).toMatchObject({ id: a1, projectId: apollo })
      // Steps 3 to 6, each refused for its own reason.
      const step3 = await link(alice, a2, b1)
      expect([step3.statusCode, step3.json().message]).toEqual([
        409,
        'That task is already linked to a task',
      ])
      const step4 = await link(alice, a1, b2)
      expect([step4.statusCode, step4.json().message]).toEqual([
        409,
        'This task is already linked to a task; remove that link first',
      ])
      const step5 = await link(alice, a2, m)
      expect([step5.statusCode, step5.json().message]).toEqual([
        400,
        'A milestone cannot be linked',
      ])
      const step6 = await link(alice, a2, a3)
      expect([step6.statusCode, step6.json().message]).toEqual([
        400,
        'A task can be linked only to a task of another project',
      ])
      expect((await linkOf(alice, a2)).linkedTask).toBeNull()
      expect((await linkOf(alice, a3)).linkedTask).toBeNull()
      expect((await linkOf(bob, b2)).linkedTask).toBeNull()

      // Steps 7 and 8.
      await ok(alice, 'PATCH', `/tasks/${a1}`, { plannedStart: '2027-03-08' })
      await ok(alice, 'PUT', `/tasks/${a1}/status`, { status: 'in-progress' })
      await ok(alice, 'PUT', `/tasks/${a1}/status`, { status: 'done' })
      // Step 9, and the negative assertion: nothing in Borealis changed.
      const b1Now = await ok<Task>(bob, 'GET', `/tasks/${b1}`)
      expect(b1Now).toMatchObject({
        plannedStart: '2027-03-01',
        plannedFinish: '2027-03-05',
        status: 'not-started',
      })
      expect(await ok<Task[]>(bob, 'GET', `/projects/${borealis}/tasks`)).toEqual(borealisBefore)

      // Steps 10 and 11.
      expect((await unlink(bob, b1)).statusCode).toBe(200)
      expect((await linkOf(alice, a1)).linkedTask).toBeNull()

      // Step 12.
      expect((await auditOf(apollo)).map((entry) => entry.action)).toEqual(['task.linked'])
      expect((await auditOf(borealis)).map((entry) => entry.action)).toEqual(['task.unlinked'])
    })
  })

  describe('TC-294: linked tasks are red while their planned dates differ, with no notification', () => {
    it('reds A1 and B1 while their starts differ, to readers of both, and notifies no one', async () => {
      const carol = await seedAccount(x.db, { username: 'carol' })
      await grantRole(x.db, carol, apollo, 'read-write')
      await grantRole(x.db, alice, borealis, 'read-only')
      for (const projectId of [apollo, borealis]) {
        expect((await call(alice, 'PUT', `/subscriptions/projects/${projectId}`)).statusCode).toBe(
          204,
        )
      }
      const a1 = await task(alice, apollo, { title: 'A1', ...WEEK })
      const a2 = await task(alice, apollo, { title: 'A2' })
      const a3 = await task(alice, apollo, { title: 'A3' })
      const b1 = await task(bob, borealis, { title: 'B1', ...WEEK })
      const b2 = await task(bob, borealis, { title: 'B2', ...WEEK })
      const b3 = await task(bob, borealis, { title: 'B3' })
      for (const [a, b] of [
        [a1, b1],
        [a2, b2],
        [a3, b3],
      ] as const) {
        expect((await link(alice, a, b)).statusCode).toBe(200)
      }
      const notificationsBefore = await ok<unknown[]>(alice, 'GET', '/notifications')

      // Step 1.
      const redOf = async (projectId: string) =>
        Object.fromEntries(
          (await ok<TaskLink[]>(alice, 'GET', `/projects/${projectId}/task-links`)).map((l) => [
            l.taskId,
            l.red,
          ]),
        )
      expect(await redOf(apollo)).toEqual({ [a1]: false, [a2]: true, [a3]: false })
      expect(await redOf(borealis)).toEqual({ [b1]: false, [b2]: true, [b3]: false })

      // Step 2: the save succeeds as any save does, with the task as its answer.
      const step2 = await call(alice, 'PATCH', `/tasks/${a1}`, { plannedStart: '2027-03-08' })
      expect(step2.statusCode).toBe(200)
      expect(Object.keys(step2.json<Task>())).toEqual(
        Object.keys(await ok<Task>(alice, 'GET', `/tasks/${a2}`)),
      )
      // Step 3.
      expect((await linkOf(alice, a1)).red).toBe(true)
      expect((await linkOf(alice, b1)).red).toBe(true)
      expect(await linkOf(carol, a1)).toEqual({ taskId: a1, linkedTask: null, red: false })

      // Steps 4 and 5.
      expect(
        (await call(bob, 'PATCH', `/tasks/${b1}`, { plannedStart: '2027-03-08' })).statusCode,
      ).toBe(200)
      expect((await linkOf(alice, a1)).red).toBe(false)
      expect((await linkOf(alice, b1)).red).toBe(false)

      // Steps 6 and 7.
      await ok(alice, 'PATCH', `/tasks/${a1}`, { plannedStart: '2027-03-15' })
      expect((await linkOf(alice, a1)).red).toBe(true)
      await ok(bob, 'POST', `/tasks/${b1}/cancel`)
      expect((await linkOf(alice, a1)).linkedTask?.id).toBe(b1)
      expect((await linkOf(alice, a1)).red).toBe(false)
      expect((await linkOf(alice, b1)).red).toBe(false)

      // Step 8: none of alice's notifications came of the link.
      expect(await ok<unknown[]>(alice, 'GET', '/notifications')).toEqual(notificationsBefore)
    })
  })

  describe('TC-295: linking and unlinking are refused without the role or the read access', () => {
    it('refuses dave, erin and bob, and lets alice link without Borealis agreeing', async () => {
      const dave = await seedAccount(x.db, { username: 'dave' })
      const erin = await seedAccount(x.db, { username: 'erin' })
      await grantRole(x.db, dave, apollo, 'read-only')
      await grantRole(x.db, erin, apollo, 'read-write')
      await grantRole(x.db, alice, borealis, 'read-only')
      await grantRole(x.db, dave, borealis, 'read-only')
      const a1 = await task(alice, apollo, { title: 'A1' })
      const b1 = await task(bob, borealis, { title: 'B1' })
      const auditBefore = [await auditOf(apollo), await auditOf(borealis)]

      const step1 = await link(dave, a1, b1)
      expect(step1.statusCode).toBe(403)
      const step2 = await link(erin, a1, b1)
      expect([step2.statusCode, step2.json().message]).toEqual([403, NOT_VISIBLE_MESSAGE])
      expect((await linkOf(alice, a1)).linkedTask).toBeNull()
      expect([await auditOf(apollo), await auditOf(borealis)]).toEqual(auditBefore)

      expect((await link(alice, a1, b1)).statusCode).toBe(200)

      const step4 = await unlink(dave, a1)
      expect(step4.statusCode).toBe(403)
      expect(step4.json().message).not.toBe(NOT_VISIBLE_MESSAGE)
      const step5 = await unlink(erin, a1)
      expect([step5.statusCode, step5.json().message]).toEqual([403, NOT_VISIBLE_MESSAGE])
      const step6 = await unlink(bob, b1)
      expect([step6.statusCode, step6.json().message]).toEqual([403, NOT_VISIBLE_MESSAGE])

      expect((await linkOf(alice, a1)).linkedTask?.id).toBe(b1)
      expect((await auditOf(apollo)).map((entry) => entry.action)).toEqual(['task.linked'])
      expect(await auditOf(borealis)).toEqual([])
    })
  })

  describe('TC-296: a proposal links two tasks once the linking task’s project approves it', () => {
    it('makes the link on approval, changing and asking nothing of Borealis', async () => {
      await grantRole(x.db, alice, borealis, 'read-only')
      const a1 = await task(alice, apollo, { title: 'A1' })
      const b1 = await task(bob, borealis, { title: 'B1' })
      const borealisBefore = await ok<Task[]>(bob, 'GET', `/projects/${borealis}/tasks`)
      const secret = (await services.apiTokens.createToken(by(alice), {})).secret
      const client = await connectMcp(url, secret)
      clients.push(client)

      // Step 1.
      const answer = await client.call<Proposal>('create_proposal', {
        groups: [
          { changes: [{ kind: 'link-task', task: { taskId: a1 }, linkedTask: { taskId: b1 } }] },
        ],
      })
      expect(answer.isError).toBe(false)
      const proposal = answer.json
      expect(proposal.projectIds).toEqual([apollo])

      // Step 2.
      type Plan = { links: TaskLink[] }
      expect((await client.call<Plan>('read_plan', { projectId: apollo })).json.links).toEqual([])

      // Step 3.
      const { planVersion } = await ok<{ planVersion: string }>(
        alice,
        'GET',
        `/proposals/${proposal.id}/preview`,
      )
      const approval = await call(alice, 'POST', `/proposals/${proposal.id}/approval`, {
        projectId: apollo,
        planVersion,
      })
      expect(approval.statusCode).toBe(200)

      // Step 4.
      const plan = (await client.call<Plan>('read_plan', { projectId: apollo })).json
      expect(plan.links).toEqual([
        {
          taskId: a1,
          linkedTask: {
            id: b1,
            projectId: borealis,
            title: 'B1',
            status: 'not-started',
            plannedStart: null,
            plannedFinish: null,
          },
          red: false,
        },
      ])
      expect((await ok<Proposal>(alice, 'GET', `/proposals/${proposal.id}`)).status).toBe(
        'approved',
      )

      // Negative: nothing in Borealis's plan changed, and Borealis was asked for nothing.
      expect(await ok<Task[]>(bob, 'GET', `/projects/${borealis}/tasks`)).toEqual(borealisBefore)
      expect(await ok<unknown[]>(bob, 'GET', `/projects/${borealis}/proposals`)).toEqual([])
    })
  })
})
