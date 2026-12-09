import { describe, expect, it } from 'vitest'
import {
  addDays,
  matchesPlanFilter,
  validSoonDays,
  validStatuses,
  type TaskSummary,
  workGroups,
} from './agent-work.ts'
import { ServiceError } from './errors.ts'
import type { Task } from './tasks.ts'

let next = 0

/** A task with only what the grouping and the filters read set; the rest left empty. */
function task(fields: Partial<Task>): Task {
  next += 1
  return {
    id: `t${next}`,
    projectId: 'p',
    title: `T${next}`,
    description: '',
    status: 'not-started',
    plannedStart: null,
    plannedFinish: null,
    durationWorkingDays: null,
    effort: null,
    aiShare: null,
    personLoad: 100,
    milestone: null,
    eligibility: null,
    assignees: [],
    loadOverrides: {},
    withoutReadAccess: [],
    actualStart: null,
    actualFinish: null,
    repositoryId: null,
    githubIssue: null,
    ...fields,
  }
}

const TODAY = '2027-03-10'
const titles = (tasks: readonly Task[]) => tasks.map((t) => t.title)

describe('addDays', () => {
  it('counts calendar days across month and year ends', () => {
    expect(addDays('2027-03-10', 7)).toBe('2027-03-17')
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01')
    expect(addDays('2027-12-30', 3)).toBe('2028-01-02')
    expect(addDays('2027-03-10', 0)).toBe('2027-03-10')
  })
})

describe('workGroups (FR-222)', () => {
  it('puts a task in every group it fits, and leaves out one that fits none', () => {
    const t1 = task({
      title: 'T1',
      status: 'in-progress',
      plannedStart: '2027-03-05',
      plannedFinish: '2027-03-15',
    })
    const t2 = task({ title: 'T2', plannedStart: '2027-03-08', plannedFinish: '2027-03-13' })
    const t3 = task({
      title: 'T3',
      status: 'in-progress',
      plannedStart: '2027-03-04',
      plannedFinish: '2027-03-09',
    })
    const t4 = task({ title: 'T4', plannedStart: '2027-03-13', plannedFinish: '2027-03-14' })
    const t5 = task({ title: 'T5', plannedStart: '2027-03-20', plannedFinish: '2027-03-21' })
    const t6 = task({ title: 'T6' })
    const t8 = task({ title: 'T8' })
    const t9 = task({
      title: 'T9',
      status: 'done',
      plannedStart: '2027-03-04',
      plannedFinish: '2027-03-07',
    })
    const blocker: TaskSummary = { id: 'b', projectId: 'p', title: 'T7', status: 'not-started' }
    const groups = workGroups(
      [t1, t2, t3, t4, t5, t6, t8, t9],
      new Map([[t6.id, [blocker]]]),
      TODAY,
      7,
    )
    expect(titles(groups.overdue)).toEqual(['T2', 'T3'])
    expect(titles(groups.inProgress)).toEqual(['T1', 'T3'])
    expect(titles(groups.startingSoon)).toEqual(['T4'])
    expect(groups.blocked).toEqual([{ task: t6, blockers: [blocker] }])
    expect(titles(workGroups([t5], new Map(), TODAY, 14).startingSoon)).toEqual(['T5'])
  })

  it('counts today itself, and the last day of the window, as starting soon', () => {
    const today = task({ title: 'today', plannedStart: TODAY })
    const last = task({ title: 'last', plannedStart: '2027-03-17' })
    const after = task({ title: 'after', plannedStart: '2027-03-18' })
    expect(titles(workGroups([today, last, after], new Map(), TODAY, 7).startingSoon)).toEqual([
      'today',
      'last',
    ])
  })

  it('does not call an in-progress or on-hold task overdue for its start alone', () => {
    const started = task({
      status: 'in-progress',
      plannedStart: '2027-03-01',
      plannedFinish: '2027-03-12',
    })
    const held = task({
      status: 'on-hold',
      plannedStart: '2027-03-01',
      plannedFinish: '2027-03-12',
    })
    const late = task({ title: 'late', status: 'on-hold', plannedFinish: '2027-03-09' })
    expect(titles(workGroups([started, held, late], new Map(), TODAY, 7).overdue)).toEqual(['late'])
  })

  it('keeps a blocked task whose open blockers the caller cannot read, naming none', () => {
    const t = task({})
    expect(workGroups([t], new Map([[t.id, []]]), TODAY, 7).blocked).toEqual([
      { task: t, blockers: [] },
    ])
  })

  it('puts no done or cancelled task in any group', () => {
    const cancelled = task({ status: 'cancelled', plannedFinish: '2027-03-01' })
    const groups = workGroups([cancelled], new Map([[cancelled.id, []]]), TODAY, 7)
    expect(groups).toEqual({ overdue: [], inProgress: [], startingSoon: [], blocked: [] })
  })
})

describe('matchesPlanFilter (FR-225)', () => {
  const a1 = task({
    title: 'A1',
    status: 'in-progress',
    assignees: ['alice'],
    plannedStart: '2027-03-01',
    plannedFinish: '2027-03-05',
  })
  const a2 = task({
    title: 'A2',
    assignees: ['bob'],
    plannedStart: '2027-03-08',
    plannedFinish: '2027-03-12',
  })
  const a3 = task({ title: 'A3' })
  const m = task({ title: 'M', milestone: { variant: 'fixed-date', date: '2027-03-06' } })
  const all = [a1, a2, a3, m]
  const kept = (filter: Parameters<typeof matchesPlanFilter>[1]) =>
    titles(all.filter((t) => matchesPlanFilter(t, filter)))

  it('keeps every task with no filter', () => {
    expect(kept({})).toEqual(['A1', 'A2', 'A3', 'M'])
  })

  it('narrows by assignee and by status', () => {
    expect(kept({ assignee: 'bob' })).toEqual(['A2'])
    expect(kept({ statuses: ['not-started'] })).toEqual(['A2', 'A3', 'M'])
  })

  it('keeps the tasks whose planned dates overlap the range, a milestone by its date', () => {
    expect(kept({ from: '2027-03-04', to: '2027-03-07' })).toEqual(['A1', 'M'])
    expect(kept({ from: '2027-03-12' })).toEqual(['A2'])
    expect(kept({ to: '2027-03-01' })).toEqual(['A1'])
  })

  it('keeps only the tasks with no dates when asked for unscheduled ones', () => {
    expect(kept({ unscheduledOnly: true })).toEqual(['A3'])
    expect(kept({ unscheduledOnly: false })).toEqual(['A1', 'A2', 'A3', 'M'])
  })

  it('applies every part together', () => {
    expect(kept({ statuses: ['not-started'], unscheduledOnly: true })).toEqual(['A3'])
    expect(kept({ assignee: 'alice', from: '2027-03-08' })).toEqual([])
  })
})

describe('the checks of the filters', () => {
  it('takes one or more known statuses, each once', () => {
    expect(validStatuses(undefined)).toBeUndefined()
    expect(validStatuses(['done', 'done', 'on-hold'])).toEqual(['done', 'on-hold'])
    for (const wrong of [[], ['finished'], 'done', [1]]) {
      expect(() => validStatuses(wrong)).toThrow(ServiceError)
    }
  })

  it('takes a whole number of days from 0 to 366, 7 when none is given', () => {
    expect(validSoonDays(undefined)).toBe(7)
    expect(validSoonDays(0)).toBe(0)
    expect(validSoonDays(366)).toBe(366)
    for (const wrong of [-1, 367, 1.5, '7']) {
      expect(() => validSoonDays(wrong)).toThrow(ServiceError)
    }
  })
})
