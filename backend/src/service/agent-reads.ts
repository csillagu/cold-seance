import { and, asc, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Executor } from '../db/client.ts'
import {
  accounts,
  projects,
  repositories,
  taskAssignees,
  taskBlockedBy,
  tasks,
} from '../db/schema.ts'
import { taskIssues } from '../db/schema/github-issues.ts'
import type { Account, AccountService } from './accounts.ts'
import {
  matchesPlanFilter,
  type PlanFilter,
  type TaskSummary,
  validRangeEnd,
  validSoonDays,
  validStatuses,
  type WorkGroups,
  workGroups,
} from './agent-work.ts'
import { TaskAssignments } from './assignment.ts'
import type { Caller } from './caller.ts'
import { ServiceError } from './errors.ts'
import { allows } from './permissions.ts'
import type { ProjectRole, ProjectRoleService } from './project-roles.ts'
import type { SavedViewService } from './saved-views.ts'
import { isUuid } from './system-admins.ts'
import type { TaskLink, TaskLinkService } from './task-links.ts'
import type { TaskRelations, TaskRelationService } from './task-relations.ts'
import { localToday, type Today } from './task-status.ts'
import { type Task, taskColumns, type TaskRow, type TaskService, toTasks } from './tasks.ts'

export type { BlockedWork, TaskSummary, WorkGroups } from './agent-work.ts'

/** A project the caller can read, with their role there and whether they can propose there. */
export interface IdentityProject {
  id: string
  name: string
  role: ProjectRole
  canPropose: boolean
}

/** Who the caller is (FR-220): their account and their projects. */
export interface Identity {
  account: Account
  projects: IdentityProject[]
}

/** A person's work (FR-222): whose it is, the window "starting soon" looked over, and the groups. */
export interface Work extends WorkGroups {
  person: { accountId: string; username: string }
  today: string
  days: number
}

/** A task's GitHub issue, named as GitHub names it. */
export interface TaskIssue {
  repositoryId: string
  owner: string
  name: string
  number: number
}

/** One task with what it is related to (FR-223). */
export interface TaskDetail {
  task: Task
  parent: TaskSummary | null
  subtasks: TaskSummary[]
  blockedBy: TaskSummary[]
  blocks: TaskSummary[]
  githubIssue: TaskIssue | null
}

/** A plan as the MCP server reads it: tasks, their relations, and their links (FR-067). */
export interface Plan {
  tasks: Task[]
  relations: TaskRelations[]
  links: TaskLink[]
}

/** What a plan read is given (FR-225): a project or a saved view, and the filters. */
export interface PlanQuery {
  projectId?: unknown
  viewId?: unknown
  /** `me` for the caller, or a username. */
  assignee?: unknown
  status?: unknown
  from?: unknown
  to?: unknown
  unscheduled?: unknown
}

/** The assignee filter value that stands for the caller. */
export const ME = 'me'

const summaryColumns = {
  id: tasks.id,
  projectId: tasks.projectId,
  title: tasks.title,
  status: tasks.status,
} as const

/**
 * The reads an AI agent makes through the MCP server beyond the plan as the REST API gives it
 * (DD-039, SC-137, SC-138, SC-139): who the caller is, the usernames of the people an answer
 * names, a person's work, one task with its relations, the task of a GitHub issue, and a plan
 * narrowed by filters. Every read shows only what the caller can read, by the same roles as
 * everywhere else (FR-113, FR-115), and none of them changes anything (FR-068).
 */
export class AgentReadService {
  readonly #db: Executor
  readonly #roles: ProjectRoleService
  readonly #accounts: AccountService
  readonly #tasks: TaskService
  readonly #relations: TaskRelationService
  readonly #views: SavedViewService
  readonly #links: TaskLinkService
  readonly #assignments: TaskAssignments
  readonly #today: Today

  constructor(
    db: Executor,
    modules: {
      roles: ProjectRoleService
      accounts: AccountService
      tasks: TaskService
      relations: TaskRelationService
      views: SavedViewService
      links: TaskLinkService
    },
    today: Today = localToday,
  ) {
    this.#db = db
    this.#roles = modules.roles
    this.#accounts = modules.accounts
    this.#tasks = modules.tasks
    this.#relations = modules.relations
    this.#views = modules.views
    this.#links = modules.links
    this.#assignments = new TaskAssignments(modules.roles)
    this.#today = today
  }

  /**
   * The caller's own account, and each project they can read, by name, with their role there,
   * directly or through a group, and whether that role lets them create a proposal changing it,
   * as proposal creation decides (FR-220).
   */
  async identity(caller: Caller): Promise<Identity> {
    const account = await this.#accounts.ownAccount(caller)
    const roles = await this.#roles.projectRolesOf(caller.accountId)
    const readable = [...roles].filter(([, role]) => allows(role, 'read'))
    if (readable.length === 0) return { account, projects: [] }
    const named = await this.#db
      .select({ id: projects.id, name: projects.name })
      .from(projects)
      .where(
        inArray(
          projects.id,
          readable.map(([id]) => id),
        ),
      )
      .orderBy(asc(projects.name), asc(projects.id))
    return {
      account,
      projects: named.flatMap(({ id, name }) => {
        const role = roles.get(id)
        return role === undefined ? [] : [{ id, name, role, canPropose: allows(role, 'edit-plan') }]
      }),
    }
  }

  /**
   * The username of each of the accounts `accountIds`, by id, in one query; ids that name no
   * account are left out. It checks nothing: the MCP server asks it only for the people an answer
   * the caller may read already names (FR-221).
   */
  async usernamesOf(accountIds: Iterable<string>): Promise<Map<string, string>> {
    const ids = [...new Set(accountIds)].filter(isUuid).map((id) => id.toLowerCase())
    if (ids.length === 0) return new Map()
    const rows = await this.#db
      .select({ id: accounts.id, username: accounts.username })
      .from(accounts)
      .where(inArray(accounts.id, ids))
    return new Map(rows.map((row) => [row.id, row.username]))
  }

  /**
   * A person's work (FR-222): the caller's own, or, given `username`, that person's, of the open
   * tasks they are assigned to in the projects the caller can read, in the four groups. `days` is
   * how far ahead "starting soon" looks, 7 when not given. Refused as invalid for a `days` that is
   * not a whole number from 0 to 366, and as not found for a username no account has.
   */
  async work(caller: Caller, query: { username?: unknown; days?: unknown }): Promise<Work> {
    const days = validSoonDays(query.days)
    const person =
      query.username === undefined
        ? await this.#accounts.ownAccount(caller)
        : await this.#accountNamed(query.username)
    const readable = await this.#roles.readableProjects(caller.accountId)
    const today = this.#today()
    const empty = { overdue: [], inProgress: [], startingSoon: [], blocked: [] }
    const answer = (groups: WorkGroups): Work => ({
      person: { accountId: person.id, username: person.username },
      today,
      days,
      ...groups,
    })
    if (readable.size === 0) return answer(empty)
    const rows = await this.#db
      .select(taskColumns)
      .from(tasks)
      .innerJoin(taskAssignees, eq(taskAssignees.taskId, tasks.id))
      .innerJoin(projects, eq(projects.id, tasks.projectId))
      .where(
        and(
          eq(taskAssignees.accountId, person.id),
          inArray(tasks.projectId, [...readable]),
          notInArray(tasks.status, ['done', 'cancelled']),
        ),
      )
      .orderBy(
        sql`${tasks.plannedStart} asc nulls last`,
        asc(projects.name),
        asc(tasks.createdAt),
        asc(tasks.id),
      )
    const assigned = await this.#complete(rows)
    const blocked = alias(tasks, 'blocked')
    const blockerRows =
      assigned.length === 0
        ? []
        : await this.#db
            .select({ taskId: taskBlockedBy.taskId, ...summaryColumns })
            .from(taskBlockedBy)
            .innerJoin(blocked, eq(blocked.id, taskBlockedBy.taskId))
            .innerJoin(tasks, eq(tasks.id, taskBlockedBy.blockerId))
            .where(
              and(
                inArray(
                  taskBlockedBy.taskId,
                  assigned.map((task) => task.id),
                ),
                notInArray(tasks.status, ['done', 'cancelled']),
              ),
            )
            .orderBy(asc(taskBlockedBy.createdAt), asc(tasks.id))
    // A task is blocked by any open blocker; only the blockers the caller can read are named.
    const openBlockers = new Map<string, TaskSummary[]>()
    for (const { taskId, ...blocker } of blockerRows) {
      const named = openBlockers.get(taskId) ?? []
      if (readable.has(blocker.projectId)) named.push(blocker)
      openBlockers.set(taskId, named)
    }
    return answer(workGroups(assigned, openBlockers, today, days))
  }

  /**
   * One task with its parent, its subtasks, the tasks it is blocked by, the tasks it blocks, and
   * its GitHub issue (FR-223); related tasks of projects the caller cannot read are left out.
   * Refused as the task's read is.
   */
  async taskDetail(caller: Caller, taskId: string): Promise<TaskDetail> {
    const task = await this.#tasks.getTask(caller, taskId)
    const relations = await this.#relations.getRelations(caller, task.id)
    const blocks = await this.#db
      .select({ id: taskBlockedBy.taskId })
      .from(taskBlockedBy)
      .innerJoin(tasks, eq(tasks.id, taskBlockedBy.taskId))
      .where(eq(taskBlockedBy.blockerId, task.id))
      .orderBy(asc(tasks.createdAt), asc(tasks.id))
    const readable = await this.#roles.readableProjects(caller.accountId)
    const ids = [
      ...(relations.parent === null ? [] : [relations.parent.id]),
      ...relations.subtasks.map((ref) => ref.id),
      ...relations.blockedBy.map((ref) => ref.id),
      ...blocks.map((ref) => ref.id),
    ]
    const summaries = await this.#summaries(ids)
    const shown = (id: string): TaskSummary[] => {
      const summary = summaries.get(id)
      return summary !== undefined && readable.has(summary.projectId) ? [summary] : []
    }
    return {
      task,
      parent: relations.parent === null ? null : (shown(relations.parent.id)[0] ?? null),
      subtasks: relations.subtasks.flatMap((ref) => shown(ref.id)),
      blockedBy: relations.blockedBy.flatMap((ref) => shown(ref.id)),
      blocks: blocks.flatMap((ref) => shown(ref.id)),
      githubIssue: await this.#issueOf(task),
    }
  }

  /**
   * The task linked to issue `number` of the repository `owner`/`name`, names compared ignoring
   * case as GitHub does, or `null` when no registered repository has that issue linked to a task,
   * or the caller cannot read the task's project, the two answered alike (FR-224). Refused as
   * invalid for an owner or name that is not text, or a number that is not a positive whole
   * number.
   */
  async taskOfIssue(
    caller: Caller,
    issue: { owner?: unknown; name?: unknown; number?: unknown },
  ): Promise<Task | null> {
    const owner = validName(issue.owner, 'owner')
    const name = validName(issue.name, 'repo')
    const { number } = issue
    if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) {
      throw new ServiceError('invalid', 'number must be a positive whole number')
    }
    const [found] = await this.#db
      .select({ taskId: taskIssues.taskId, projectId: tasks.projectId })
      .from(taskIssues)
      .innerJoin(repositories, eq(repositories.id, taskIssues.repositoryId))
      .innerJoin(tasks, eq(tasks.id, taskIssues.taskId))
      .where(
        and(
          sql`lower(${repositories.owner}) = lower(${owner})`,
          sql`lower(${repositories.name}) = lower(${name})`,
          eq(taskIssues.number, number),
        ),
      )
    if (found === undefined) return null
    const readable = await this.#roles.readableProjects(caller.accountId)
    if (!readable.has(found.projectId)) return null
    return this.#tasks.getTask(caller, found.taskId)
  }

  /**
   * A plan (FR-225): one project's, or a saved view's, opened as the REST API opens it, across
   * every project it covers, exactly one of the two being given (SRC-307); narrowed by any of the
   * filters, which all apply together; with the relations and links of the tasks it keeps only.
   * The relations are read in one query a project. Refused as invalid when both or neither of a
   * project and a view are given or a filter is not valid; as not found for an assignee username
   * no account has; and as the project's or the view's read is.
   */
  async readPlan(caller: Caller, query: PlanQuery): Promise<Plan> {
    const hasProject = query.projectId !== undefined
    const hasView = query.viewId !== undefined
    if (hasProject === hasView) {
      throw new ServiceError('invalid', 'Give exactly one of projectId and viewId')
    }
    const filter = await this.#filter(caller, query)
    let all: Task[]
    let relations: TaskRelations[]
    if (hasProject) {
      const projectId = validId(query.projectId, 'projectId')
      all = await this.#tasks.listTasks(caller, projectId)
      relations = await this.#relations.listRelations(caller, projectId)
    } else {
      const viewId = validId(query.viewId, 'viewId')
      all = await this.#views.openView(caller, viewId)
      relations = await this.#views.openViewRelations(caller, viewId)
    }
    const kept = all.filter((task) => matchesPlanFilter(task, filter))
    const keptIds = new Set(kept.map((task) => task.id))
    const links: TaskLink[] = []
    for (const projectId of new Set(kept.map((task) => task.projectId))) {
      links.push(...(await this.#links.listLinks(caller, projectId)))
    }
    return {
      tasks: kept,
      relations: relations.filter((each) => keptIds.has(each.taskId)),
      links: links.filter((link) => keptIds.has(link.taskId)),
    }
  }

  async #filter(caller: Caller, query: PlanQuery): Promise<PlanFilter> {
    const filter: PlanFilter = {}
    if (query.assignee !== undefined) {
      filter.assignee =
        query.assignee === ME ? caller.accountId : (await this.#accountNamed(query.assignee)).id
    }
    const statuses = validStatuses(query.status)
    if (statuses !== undefined) filter.statuses = statuses
    const from = validRangeEnd(query.from, 'from')
    const to = validRangeEnd(query.to, 'to')
    if (from !== undefined && to !== undefined && from > to) {
      throw new ServiceError('invalid', 'from must not be after to')
    }
    if (from !== undefined) filter.from = from
    if (to !== undefined) filter.to = to
    if (query.unscheduled !== undefined) {
      if (typeof query.unscheduled !== 'boolean') {
        throw new ServiceError('invalid', 'unscheduled must be true or false')
      }
      filter.unscheduledOnly = query.unscheduled
    }
    return filter
  }

  /** The account with the username, matched ignoring case as sign-in matches it. */
  async #accountNamed(username: unknown): Promise<{ id: string; username: string }> {
    if (typeof username !== 'string' || username.trim() === '') {
      throw new ServiceError('invalid', 'username must be a username')
    }
    const [account] = await this.#db
      .select({ id: accounts.id, username: accounts.username })
      .from(accounts)
      .where(sql`lower(${accounts.username}) = lower(${username})`)
    if (account === undefined) {
      throw new ServiceError('not-found', 'There is no account with that username')
    }
    return account
  }

  /** Tasks read with `taskColumns`, of any projects, completed as their projects' reads do. */
  async #complete(rows: readonly TaskRow[]): Promise<Task[]> {
    const byProject = new Map<string, TaskRow[]>()
    for (const row of rows)
      byProject.set(row.projectId, [...(byProject.get(row.projectId) ?? []), row])
    const done = new Map<string, Task>()
    for (const [projectId, projectRows] of byProject) {
      for (const task of await toTasks(this.#assignments, this.#db, projectId, projectRows)) {
        done.set(task.id, task)
      }
    }
    return rows.flatMap((row) => done.get(row.id) ?? [])
  }

  async #summaries(ids: readonly string[]): Promise<Map<string, TaskSummary>> {
    if (ids.length === 0) return new Map()
    const rows = await this.#db
      .select(summaryColumns)
      .from(tasks)
      .where(inArray(tasks.id, [...new Set(ids)]))
    return new Map(rows.map((row) => [row.id, row]))
  }

  async #issueOf(task: Task): Promise<TaskIssue | null> {
    if (task.githubIssue === null) return null
    const [repository] = await this.#db
      .select({ owner: repositories.owner, name: repositories.name })
      .from(repositories)
      .where(eq(repositories.id, task.githubIssue.repositoryId))
    if (repository === undefined) return null
    return {
      repositoryId: task.githubIssue.repositoryId,
      ...repository,
      number: task.githubIssue.number,
    }
  }
}

function validId(value: unknown, name: string): string {
  if (typeof value !== 'string' || !isUuid(value)) {
    throw new ServiceError('invalid', `${name} must be an id`)
  }
  return value
}

function validName(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ServiceError('invalid', `${name} must be a name`)
  }
  return value.trim()
}
