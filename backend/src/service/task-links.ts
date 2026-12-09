import { asc, eq, inArray, sql } from 'drizzle-orm'
import type { Executor, Transaction } from '../db/client.ts'
import { taskLinks, tasks } from '../db/schema.ts'
import type { AuditLogService } from './audit.ts'
import type { Caller } from './caller.ts'
import { ServiceError } from './errors.ts'
import type { TaskStatus } from './permissions.ts'
import type { ProjectRoleService } from './project-roles.ts'
import { isUuid } from './system-admins.ts'

/** The task at the other end of a link, as a link shows it. */
export interface LinkedTask {
  id: string
  projectId: string
  title: string
  status: TaskStatus
  /** A date, `YYYY-MM-DD`, or `null` when the task has none. */
  plannedStart: string | null
  /** A date, `YYYY-MM-DD`, or `null` when the task has none. */
  plannedFinish: string | null
}

/**
 * A task's link to a task of another project (FR-217), as its reader may see it: the task at the
 * other end, or `null` while the task is linked to none, or to a task of a project the reader
 * cannot read (FR-218). `red` is whether both tasks are shown in red: their planned starts or
 * planned finishes differ, a date differing from none, and neither of them is cancelled (FR-218).
 */
export interface TaskLink {
  taskId: string
  linkedTask: LinkedTask | null
  red: boolean
}

/** A task as the link module reads it. */
interface Found {
  id: string
  projectId: string
  title: string
  status: TaskStatus
  milestone: boolean
  plannedStart: string | null
  plannedFinish: string | null
}

const found = {
  id: tasks.id,
  projectId: tasks.projectId,
  title: tasks.title,
  status: tasks.status,
  milestone: sql<boolean>`${tasks.milestoneVariant} is not null`,
  plannedStart: tasks.plannedStart,
  plannedFinish: tasks.plannedFinish,
} as const

/**
 * The key of the transaction-level advisory lock every change of a link takes, so that two links
 * made at once cannot both pass the check that neither task is linked yet. A link joins two
 * projects, so the lock is one for the whole tool.
 */
const LINKS_LOCK = 0x5c_01_33

/**
 * Whether two linked tasks are shown in red (FR-218): their planned starts differ, or their
 * planned finishes do, a planned date differing from none and none not from none (SRC-304); never
 * while either of them is cancelled (SRC-303). Worked out whenever a link is read, from the tasks
 * as they are, so that nothing is stored, and nobody notified or warned, when they come to differ.
 */
export function linkIsRed(
  a: Pick<Found, 'status' | 'plannedStart' | 'plannedFinish'>,
  b: Pick<Found, 'status' | 'plannedStart' | 'plannedFinish'>,
): boolean {
  if (a.status === 'cancelled' || b.status === 'cancelled') return false
  return a.plannedStart !== b.plannedStart || a.plannedFinish !== b.plannedFinish
}

/**
 * The task link module of the service layer (DD-039, SC-133): it records the links between a task
 * and a task of another project (FR-217), and tells which linked tasks are red (FR-218).
 *
 * - A task is linked to at most one task, which is of another project; a milestone is linked to
 *   none (SRC-303).
 * - A link is made from either of its tasks and removed from either, by someone with the
 *   read-write role in that task's project who can read the other task's project (FR-219); the
 *   other project is not asked.
 * - Each link made or removed is recorded in the audit log of the project of the task it was made
 *   or removed from, and in no other (SRC-303).
 * - A link puts no constraint between its tasks (SRC-300): it schedules, moves and finishes
 *   nothing, raises no red flag in the register, and notifies no one (FR-218).
 * - A link, and whether it is red, is shown only to someone who can read both tasks' projects
 *   (SRC-304); to anyone else the task reads as linked to none.
 */
export class TaskLinkService {
  readonly #db: Executor
  readonly #audit: AuditLogService
  readonly #roles: ProjectRoleService

  constructor(db: Executor, audit: AuditLogService, roles: ProjectRoleService) {
    this.#db = db
    this.#audit = audit
    this.#roles = roles
  }

  /**
   * The task's link, for anyone with a role in its project. Refused as not found if there is no
   * such task, and as not visible to someone with no role in its project.
   */
  async getLink(caller: Caller, taskId: string): Promise<TaskLink> {
    const task = await this.#find(taskId, this.#db)
    await this.#roles.permissions.require(caller, task.projectId, 'read')
    return this.#linkOf(caller, this.#db, task)
  }

  /**
   * The links of the project's tasks that are linked to a task the caller can read, in the order
   * the tasks were created, for anyone with a role in the project; refused as not visible to
   * anyone else (FR-017). They are read together, for the views that mark linked tasks red.
   */
  async listLinks(caller: Caller, projectId: string): Promise<TaskLink[]> {
    await this.#roles.permissions.require(caller, projectId, 'read')
    const own = await this.#db
      .select({ ...found, linkedTaskId: taskLinks.linkedTaskId })
      .from(taskLinks)
      .innerJoin(tasks, eq(tasks.id, taskLinks.taskId))
      .where(eq(tasks.projectId, projectId))
      .orderBy(asc(tasks.createdAt), asc(tasks.id))
    if (own.length === 0) return []
    const others = new Map(
      (
        await this.#db
          .select(found)
          .from(tasks)
          .where(
            inArray(
              tasks.id,
              own.map((row) => row.linkedTaskId),
            ),
          )
      ).map((task) => [task.id, task]),
    )
    const readable = await this.#roles.readableProjects(caller.accountId)
    const links: TaskLink[] = []
    for (const task of own) {
      const other = others.get(task.linkedTaskId)
      if (other === undefined || !readable.has(other.projectId)) continue
      links.push(linkBetween(task, other))
    }
    return links
  }

  /**
   * Links the task to `linkedTaskId`, a task of another project. Refused as not found if either
   * task does not exist; as not visible to someone with no role in the task's project, or who
   * cannot read the other task's project (FR-219, FR-017); as forbidden to someone whose role in
   * the task's project does not allow editing its plan (FR-219). Refused as invalid if the two
   * tasks are of one project or either is a milestone, and as a conflict if either is linked
   * already (FR-217).
   */
  async link(caller: Caller, taskId: string, linkedTaskId: unknown): Promise<TaskLink> {
    return this.#change(caller, taskId, async (tx, task) => {
      const other = await this.#find(linkedTaskId, tx)
      if (other.projectId === task.projectId) {
        throw invalid('A task can be linked only to a task of another project')
      }
      // Before anything about the other task is told, so that someone who cannot read its project
      // learns nothing about it (FR-017, FR-219).
      await this.#roles.permissions.require(caller, other.projectId, 'read', tx)
      if (task.milestone || other.milestone) throw invalid('A milestone cannot be linked')
      if (await linkedTaskOf(tx, task.id)) {
        throw conflict('This task is already linked to a task; remove that link first')
      }
      if (await linkedTaskOf(tx, other.id)) {
        throw conflict('That task is already linked to a task')
      }
      await tx.insert(taskLinks).values([
        { taskId: task.id, linkedTaskId: other.id },
        { taskId: other.id, linkedTaskId: task.id },
      ])
      await this.#audit.record(tx, caller, {
        action: 'task.linked',
        subject: { type: 'task', id: task.id },
        projectId: task.projectId,
        details: { linkedTaskId: other.id, linkedProjectId: other.projectId },
      })
    })
  }

  /**
   * Removes the task's link. Refused as not found if there is no such task or it is linked to no
   * task; as not visible to someone with no role in the task's project, or who cannot read the
   * other task's project; and as forbidden to someone whose role in the task's project does not
   * allow editing its plan (FR-219).
   */
  async unlink(caller: Caller, taskId: string): Promise<TaskLink> {
    return this.#change(caller, taskId, async (tx, task) => {
      const otherId = await linkedTaskOf(tx, task.id)
      if (otherId === undefined) throw new ServiceError('not-found', 'The task is not linked')
      const other = await this.#find(otherId, tx)
      await this.#roles.permissions.require(caller, other.projectId, 'read', tx)
      await tx.delete(taskLinks).where(inArray(taskLinks.taskId, [task.id, other.id]))
      await this.#audit.record(tx, caller, {
        action: 'task.unlinked',
        subject: { type: 'task', id: task.id },
        projectId: task.projectId,
        details: { linkedTaskId: other.id, linkedProjectId: other.projectId },
      })
    })
  }

  /**
   * Runs a change of the task's link in one transaction: the task is looked up and the caller's
   * right to edit its project's plan checked first, so that a refusal tells nothing about what
   * was sent; then the links lock is taken, so that the change is checked against the links as
   * they are. Answers the task's link after the change.
   */
  async #change(
    caller: Caller,
    taskId: string,
    apply: (tx: Transaction, task: Found) => Promise<void>,
  ): Promise<TaskLink> {
    return this.#db.transaction(async (tx) => {
      const task = await this.#find(taskId, tx)
      // A task never changes project, nor becomes a milestone or stops being one, after the check.
      await this.#roles.permissions.require(caller, task.projectId, 'edit-plan', tx)
      await tx.execute(sql`select pg_advisory_xact_lock(${LINKS_LOCK})`)
      await apply(tx, task)
      return this.#linkOf(caller, tx, task)
    })
  }

  /** The task's link as the caller may see it: none if they cannot read the other's project. */
  async #linkOf(caller: Caller, executor: Executor, task: Found): Promise<TaskLink> {
    const otherId = await linkedTaskOf(executor, task.id)
    const none: TaskLink = { taskId: task.id, linkedTask: null, red: false }
    if (otherId === undefined) return none
    const other = await this.#find(otherId, executor)
    const readable = await this.#roles.readableProjects(caller.accountId, executor)
    return readable.has(other.projectId) ? linkBetween(task, other) : none
  }

  async #find(taskId: unknown, executor: Executor): Promise<Found> {
    const [task] =
      typeof taskId === 'string' && isUuid(taskId)
        ? await executor.select(found).from(tasks).where(eq(tasks.id, taskId))
        : []
    if (!task) throw new ServiceError('not-found', 'There is no such task')
    return task
  }
}

function linkBetween(task: Found, other: Found): TaskLink {
  return {
    taskId: task.id,
    linkedTask: {
      id: other.id,
      projectId: other.projectId,
      title: other.title,
      status: other.status,
      plannedStart: other.plannedStart,
      plannedFinish: other.plannedFinish,
    },
    red: linkIsRed(task, other),
  }
}

/** The task linked to `taskId`, if any. */
async function linkedTaskOf(executor: Executor, taskId: string): Promise<string | undefined> {
  const [row] = await executor
    .select({ linkedTaskId: taskLinks.linkedTaskId })
    .from(taskLinks)
    .where(eq(taskLinks.taskId, taskId))
  return row?.linkedTaskId
}

function invalid(message: string): ServiceError {
  return new ServiceError('invalid', message)
}

function conflict(message: string): ServiceError {
  return new ServiceError('conflict', message)
}
