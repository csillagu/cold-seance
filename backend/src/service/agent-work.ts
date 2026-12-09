import { TASK_STATUSES } from '../db/schema.ts'
import { isDate } from './dates.ts'
import { ServiceError } from './errors.ts'
import type { TaskStatus } from './permissions.ts'
import type { Task } from './tasks.ts'

/**
 * How many days ahead "starting soon" looks when the caller does not choose (FR-222): 7, as the
 * owner set it (SRC-306).
 */
export const DEFAULT_SOON_DAYS = 7

/** The most days ahead "starting soon" may be asked to look: a year. */
export const MAX_SOON_DAYS = 366

/** The statuses of a task that is out of the plan's open work: finished or cancelled. */
const CLOSED: ReadonlySet<TaskStatus> = new Set(['done', 'cancelled'])

/** Whether the task is still open work: neither done nor cancelled. */
export function isOpen(task: Pick<Task, 'status'>): boolean {
  return !CLOSED.has(task.status)
}

/** The date `days` days after `date`, both `YYYY-MM-DD`, counted in calendar days. */
export function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

/**
 * The first and last day a task takes in the plan, for a date range to compare with: its planned
 * start and finish, either standing for both when it has only one, or a milestone's date; `null`
 * for an unscheduled task, which has none of them.
 */
export function plannedSpan(task: Task): { first: string; last: string } | null {
  const first = task.plannedStart ?? task.plannedFinish ?? task.milestone?.date ?? null
  const last = task.plannedFinish ?? task.plannedStart ?? task.milestone?.date ?? null
  return first === null || last === null ? null : { first, last }
}

/**
 * What the MCP server's plan read can be narrowed by (FR-225): an assignee, by account id; one or
 * more statuses; a date range, either end of which may be left open; unscheduled tasks only.
 */
export interface PlanFilter {
  assignee?: string
  statuses?: readonly TaskStatus[]
  from?: string
  to?: string
  unscheduledOnly?: boolean
}

/**
 * Whether the task meets every part of the filter: assigned to its assignee; in one of its
 * statuses; with planned dates that overlap its range, an unscheduled task never doing so
 * (SRC-307); unscheduled, when only those are asked for.
 */
export function matchesPlanFilter(task: Task, filter: PlanFilter): boolean {
  if (filter.assignee !== undefined && !task.assignees.includes(filter.assignee)) return false
  if (filter.statuses !== undefined && !filter.statuses.includes(task.status)) return false
  const span = plannedSpan(task)
  if (filter.from !== undefined || filter.to !== undefined) {
    if (span === null) return false
    if (filter.from !== undefined && span.last < filter.from) return false
    if (filter.to !== undefined && span.first > filter.to) return false
  }
  if (filter.unscheduledOnly === true && span !== null) return false
  return true
}

/** The statuses a plan read is narrowed to, checked; `undefined` when none are given. */
export function validStatuses(value: unknown): TaskStatus[] | undefined {
  if (value === undefined) return undefined
  const isStatus = (status: unknown): status is TaskStatus =>
    TASK_STATUSES.some((each) => each === status)
  const list: unknown[] = Array.isArray(value) ? value : []
  const statuses = list.filter(isStatus)
  if (statuses.length === 0 || statuses.length !== list.length) {
    throw new ServiceError(
      'invalid',
      `status must be a list of one or more of ${TASK_STATUSES.join(', ')}`,
    )
  }
  return [...new Set(statuses)]
}

/** A date range end, checked; `undefined` when not given. */
export function validRangeEnd(value: unknown, name: 'from' | 'to'): string | undefined {
  if (value === undefined) return undefined
  if (!isDate(value)) throw new ServiceError('invalid', `${name} must be a date, YYYY-MM-DD`)
  return value
}

/** The number of days "starting soon" looks ahead, checked; the default when not given. */
export function validSoonDays(value: unknown): number {
  if (value === undefined) return DEFAULT_SOON_DAYS
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_SOON_DAYS) {
    throw new ServiceError('invalid', `days must be a whole number from 0 to ${MAX_SOON_DAYS}`)
  }
  return value
}

/** A task as a relation or a group names it: which task, its project, title and status. */
export interface TaskSummary {
  id: string
  projectId: string
  title: string
  status: TaskStatus
}

/** A blocked task of a person's work, with the blockers the caller can read that hold it up. */
export interface BlockedWork {
  task: Task
  blockers: TaskSummary[]
}

/** A person's work in the four groups of FR-222; a task is in each group it fits. */
export interface WorkGroups {
  overdue: Task[]
  inProgress: Task[]
  startingSoon: Task[]
  blocked: BlockedWork[]
}

/**
 * Sorts a person's open tasks into the four groups of FR-222 (SRC-306), each in the order given,
 * a task being put in every group it fits and in none if it fits none:
 *
 * - overdue: its planned finish is before today, or it is not started and its planned start is;
 * - in progress: its status is in progress;
 * - starting soon: not started, with its planned start from today to `days` days after it;
 * - blocked: one of its blockers is neither done nor cancelled. `openBlockers` holds, for each
 *   such task, those blockers the caller can read, which may be none; a task it does not hold is
 *   not blocked.
 *
 * A done or cancelled task is in no group.
 */
export function workGroups(
  tasks: readonly Task[],
  openBlockers: ReadonlyMap<string, TaskSummary[]>,
  today: string,
  days: number,
): WorkGroups {
  const soonEnd = addDays(today, days)
  const groups: WorkGroups = { overdue: [], inProgress: [], startingSoon: [], blocked: [] }
  for (const task of tasks) {
    if (!isOpen(task)) continue
    const notStarted = task.status === 'not-started'
    const { plannedStart: start, plannedFinish: finish } = task
    if ((finish !== null && finish < today) || (notStarted && start !== null && start < today)) {
      groups.overdue.push(task)
    }
    if (task.status === 'in-progress') groups.inProgress.push(task)
    if (notStarted && start !== null && start >= today && start <= soonEnd) {
      groups.startingSoon.push(task)
    }
    const blockers = openBlockers.get(task.id)
    if (blockers !== undefined) groups.blocked.push({ task, blockers })
  }
  return groups
}
