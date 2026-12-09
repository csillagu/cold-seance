import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { TaskChanges } from '../tasks/TaskEditForm.tsx'
import { DrawLane } from './DrawLane.tsx'
import { drawMode, spanText } from './gantt-draw.ts'
import {
  type BarEnd,
  daysDragged,
  movable,
  resizable,
  resizeChanges,
  resizeDays,
} from './gantt-edit.ts'
import {
  addDays,
  type ApiTask,
  arrowPath,
  type BaselineBar,
  daysBetween,
  formatDay,
  formatMonth,
  type GanttDay,
  type GanttDependency,
  type GanttModel,
  type GanttRow,
  type PendingBar,
  type ProposedRow,
  type UnscheduledRow,
} from './gantt-model.ts'
import { avatarColour } from './avatar.ts'
import './gantt.css'

/** The width of a day on the timeline, and the height of a row, in pixels, as the design draws them. */
const DAY_WIDTH = 44
const ROW_HEIGHT = 40
/** The height of the heading row of the unscheduled tasks. */
const GROUP_HEIGHT = 32

/** Where a bar sits within its row, and how tall it is. */
const BAR_TOP = 8
const BAR_HEIGHT = 18
/** The half width of a milestone's diamond, from its centre to its tip. */
const DIAMOND = 11

/** How far, in pixels, a bar must be dragged before it counts as a move rather than a click. */
const CLICK_SLOP = 4

/** A person as the Gantt names them: by their username, from the project's members. */
export type PeopleById = ReadonlyMap<string, string>

/**
 * What the viewer can do on the Gantt (SC-067, FR-053): each is sent to the REST API by the page,
 * which allows or refuses it by the viewer's role in the task's project (FR-060).
 */
export interface GanttEditing {
  /** Moves `task`, drawn from `start`, by `days` days: its bar was dragged. */
  onMove: (task: ApiTask, start: string, days: number) => void
  /** Makes `changes` to `task`: an end of its bar was dragged (#223). */
  onResize: (task: ApiTask, changes: TaskChanges) => void
  /** Makes `task` blocked by `blocker`: a dependency was drawn from `blocker` to `task`. */
  onLink: (task: ApiTask, blocker: ApiTask) => void
  /**
   * Makes `changes` to an unscheduled `task`: its bar was drawn on its lane, or a fixed-date
   * milestone placed on it (#228). Resolves true once saved and the Gantt read again, false if
   * refused.
   */
  onSchedule: (task: ApiTask, changes: TaskChanges) => Promise<boolean>
}

/** A task just scheduled by drawing on its lane: where its row was, to follow it to its new place. */
interface Arrival {
  id: string
  /** The top of its row in the unscheduled part, in viewport pixels. */
  top: number
}

/** Whether the viewer asked for less motion. */
function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** A point in the timeline's pixels, from the top left of its first row. */
interface Point {
  x: number
  y: number
}

/** A drag under way: a bar being moved or resized, or a dependency being drawn from a bar. */
type Drag =
  | { kind: 'move'; row: GanttRow; x0: number; dx: number; pointer: number }
  | { kind: 'resize'; row: GanttRow; end: BarEnd; x0: number; dx: number; pointer: number }
  | { kind: 'link'; row: GanttRow; from: Point; to: Point; pointer: number }

interface GanttProps {
  /** What it is a Gantt of, for its accessible name. */
  name: string
  model: GanttModel
  people: PeopleById
  /** Today, `YYYY-MM-DD`: marked on the timeline if it lies within it. */
  today: string
  /** What the viewer can change on it; without it, its bars cannot be dragged. */
  editing?: GanttEditing
  /** Opens the task dialog of a task: its title, or its bar, was clicked (#209). */
  onOpen?: (task: ApiTask) => void
}

/**
 * The Gantt timeline (SC-031, DD-042): the tasks as bars on their dates, the dependencies between
 * them as arrows, the milestones as diamonds, and constraint violations and tasks whose assigned
 * people cannot do them in red (FR-049, FR-013, FR-020), as the approved design draws it (SRC-249).
 * A table of the tasks on the left, the timeline on the right; the panel scrolls sideways, with the
 * table kept in view. Below the scheduled tasks, the unscheduled ones (SC-064, FR-004, FR-145);
 * cancelled tasks are drawn faded (FR-129); a selected baseline's bars lie under the planned ones
 * (SC-065, FR-050). What a proposal under review would change is drawn apart from the live plan,
 * as dashed pending bars beside the live ones, and the tasks it would create as rows of their own
 * after the live plan's (SC-068, FR-073).
 *
 * With `editing`, what it shows can be changed on it (SC-067, FR-053): a bar dragged sideways
 * by its middle moves its task by whole days, and by one of its ends moves only that end (#223); a
 * done or cancelled task's bar is frozen. A line drawn from the handle at a bar's end to another
 * task makes that task blocked by it. With `onOpen`, a click on a task's title, or on its bar when
 * the Gantt can be edited, opens the task dialog, the same as every view's (#209).
 *
 * An unscheduled task's lane is drawn on to give it dates (#228): its bar dragged out by whole
 * days, or a fixed-date milestone placed with a click. Once saved, the task moves up into the
 * scheduled rows, followed there by a short transition, and stays selected; its new dates are
 * announced to screen readers.
 */
export function Gantt({ name, model, people, today, editing, onOpen }: GanttProps) {
  const { rows, unscheduled, proposed, days, dependencies, baseline } = model
  const [drag, setDrag] = useState<Drag | null>(null)
  const arrows = useRef<SVGSVGElement>(null)
  const body = useRef<HTMLDivElement>(null)
  /** The task selected by drawing on its lane, by id (#228). */
  const [selected, setSelected] = useState<string | null>(null)
  /** What was last said to screen readers of a task scheduled by drawing (#228). */
  const [announced, setAnnounced] = useState('')
  const arrival = useRef<Arrival | null>(null)
  /** The chart's scroll area, which opens on today and is brought back to it by "Today" (#256). */
  const scroller = useRef<HTMLDivElement>(null)
  const opened = useRef(false)
  const firstDay = days[0]?.date
  useEffect(() => {
    if (opened.current || firstDay === undefined) return
    const index = daysBetween(firstDay, today)
    if (index < 0 || index >= days.length) return
    opened.current = true
    if (scroller.current) scroller.current.scrollLeft = todayScroll(index)
  }, [firstDay, today, days.length])

  // A task scheduled by drawing on its lane, once read again among the scheduled rows: its row is
  // moved from where it was to its new place with a short transition, and its dates announced.
  useLayoutEffect(() => {
    const coming = arrival.current
    if (!coming) return
    const row = rows.find((candidate) => candidate.task.id === coming.id)
    const element = body.current?.querySelector<HTMLElement>(
      `[data-task-id="${coming.id}"]:not([data-unscheduled])`,
    )
    if (!row || !element) return
    arrival.current = null
    setAnnounced(`Scheduled ${row.task.title}: ${spanText(row)}`)
    const by = coming.top - element.getBoundingClientRect().top
    if (by !== 0 && typeof element.animate === 'function' && !reducedMotion()) {
      element.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], {
        duration: 320,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      })
    }
  }, [rows])
  if (rows.length === 0 && unscheduled.length === 0 && proposed.length === 0) {
    return <p className="page__note">This project has no tasks yet.</p>
  }
  const first = days[0]?.date ?? today
  const timelineWidth = days.length * DAY_WIDTH
  const todayIndex = daysBetween(first, today)
  const showToday = todayIndex >= 0 && todayIndex < days.length
  const group = (count: number) => (count > 0 ? GROUP_HEIGHT + count * ROW_HEIGHT : 0)
  const bodyHeight = rows.length * ROW_HEIGHT + group(unscheduled.length) + group(proposed.length)
  /** The non-working days of the global calendar on the timeline, for resizing a bar (#223). */
  const nonWorking = new Set(days.filter((day) => day.nonWorking).map((day) => day.date))
  const pending =
    proposed.length > 0 || [...rows, ...unscheduled].some((row) => row.pending.length > 0)

  /** Where the pointer is, in the timeline's pixels. */
  const pointAt = (event: ReactPointerEvent): Point => {
    const box = arrows.current?.getBoundingClientRect()
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
  }
  const startMove = (row: GanttRow, event: ReactPointerEvent<HTMLElement>) => {
    if (!editing || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ kind: 'move', row, x0: event.clientX, dx: 0, pointer: event.pointerId })
  }
  const startResize = (row: GanttRow, end: BarEnd, event: ReactPointerEvent<HTMLElement>) => {
    if (!editing || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ kind: 'resize', row, end, x0: event.clientX, dx: 0, pointer: event.pointerId })
  }
  const startLink = (row: GanttRow, index: number, event: ReactPointerEvent<HTMLElement>) => {
    if (!editing || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const from = ends(row, index, first).out
    setDrag({ kind: 'link', row, from, to: pointAt(event), pointer: event.pointerId })
  }
  const onPointerMove = (event: ReactPointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return
    if (drag.kind === 'link') setDrag({ ...drag, to: pointAt(event) })
    else setDrag({ ...drag, dx: event.clientX - drag.x0 })
  }
  const onPointerUp = (event: ReactPointerEvent) => {
    if (!drag || !editing || event.pointerId !== drag.pointer) return
    setDrag(null)
    const { task } = drag.row
    if (drag.kind === 'move') {
      const moved = Math.abs(drag.dx) >= CLICK_SLOP
      const by = movable(task, drag.row.parent) && moved ? daysDragged(drag.dx, DAY_WIDTH) : 0
      if (by !== 0) editing.onMove(task, drag.row.start, by)
      else if (!moved) onOpen?.(task)
      return
    }
    if (drag.kind === 'resize') {
      const by = Math.abs(drag.dx) >= CLICK_SLOP ? daysDragged(drag.dx, DAY_WIDTH) : 0
      const changes =
        resizable(task, drag.row.parent) && by !== 0
          ? resizeChanges(task, drag.row, drag.end, by, (date) => nonWorking.has(date))
          : null
      if (changes) editing.onResize(task, changes)
      return
    }
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-task-id]')?.dataset['taskId']
    const blocked = [...rows, ...unscheduled].find((other) => other.task.id === target)?.task
    if (blocked && blocked.id !== task.id) editing.onLink(blocked, task)
  }
  /** Schedules an unscheduled task drawn on its lane, from where its row is (#228). */
  const schedule = (task: ApiTask, changes: TaskChanges, top: number): Promise<boolean> => {
    if (!editing) return Promise.resolve(false)
    arrival.current = { id: task.id, top }
    return editing.onSchedule(task, changes).then((saved) => {
      if (!saved && arrival.current?.id === task.id) arrival.current = null
      return saved
    })
  }
  /** Leaves the task selected only while the pointer is pressed on its own row. */
  const keepSelection = (event: ReactPointerEvent) => {
    if (selected === null || !(event.target instanceof Element)) return
    const on = event.target.closest<HTMLElement>('[data-task-id]')?.dataset['taskId']
    if (on !== selected) setSelected(null)
  }
  const rowEditing = (row: GanttRow, index: number): RowEditing | undefined =>
    editing && {
      dx: drag?.kind === 'move' && drag.row.task.id === row.task.id ? drag.dx : 0,
      resizing:
        drag?.kind === 'resize' && drag.row.task.id === row.task.id
          ? { end: drag.end, dx: drag.dx }
          : null,
      movable: movable(row.task, row.parent),
      resizable: resizable(row.task, row.parent),
      onBarDown: (event) => startMove(row, event),
      onEndDown: (end, event) => startResize(row, end, event),
      onHandleDown: (event) => startLink(row, index, event),
    }

  return (
    <div className="gantt">
      <div className="gantt__toolbar">
        <button
          type="button"
          className="gantt__today-button"
          disabled={!showToday}
          title={showToday ? undefined : 'Today is outside the timeline'}
          onClick={() => {
            if (scroller.current) scroller.current.scrollLeft = todayScroll(todayIndex)
          }}
        >
          Today
        </button>
        <Legend
          baseline={baseline}
          crossProject={dependencies.some((dependency) => dependency.crossProject)}
          pending={pending}
        />
      </div>
      <div className="gantt__scroll" ref={scroller}>
        <div role="table" aria-label={name} className="gantt__table">
          <div role="rowgroup" className="gantt__head">
            <div role="row" className="gantt__row gantt__row--head">
              <div className="gantt__left gantt__left--head">
                <span role="columnheader">Task</span>
                <span role="columnheader">Assigned</span>
                <span role="columnheader">Start</span>
                <span role="columnheader" className="gantt__num">
                  Days
                </span>
              </div>
              <div className="gantt__timeline-head" style={{ width: timelineWidth }}>
                <div className="gantt__months" aria-hidden="true">
                  {months(days.map((day) => day.date)).map((month) => (
                    <span
                      key={month.date}
                      className="gantt__month"
                      style={{ left: month.index * DAY_WIDTH, width: month.length * DAY_WIDTH }}
                    >
                      {formatMonth(month.date)}
                    </span>
                  ))}
                </div>
                <div className="gantt__days">
                  {days.map((day) => (
                    <span
                      key={day.date}
                      role="columnheader"
                      aria-label={formatDay(day.date, true)}
                      data-date={day.date}
                      className={
                        'gantt__day' +
                        (day.nonWorking ? ' gantt__day--off' : '') +
                        (day.date === today ? ' gantt__day--today' : '')
                      }
                    >
                      <span className="gantt__weekday">{WEEKDAY_LETTERS[weekdayOf(day.date)]}</span>
                      <span className="gantt__date">{Number(day.date.slice(8))}</span>
                    </span>
                  ))}
                </div>
                {showToday && (
                  <span className="gantt__today-tag" style={{ left: todayIndex * DAY_WIDTH }}>
                    Today {formatDay(today)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div
            role="rowgroup"
            ref={body}
            className={'gantt__body' + (drag ? ` gantt__body--${drag.kind}` : '')}
            onPointerDownCapture={keepSelection}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => setDrag(null)}
          >
            {rows.map((row, index) => (
              <TaskRow
                key={row.task.id}
                row={row}
                first={first}
                people={people}
                baseline={baseline}
                editing={rowEditing(row, index)}
                selected={row.task.id === selected}
                onOpen={onOpen && (() => onOpen(row.task))}
              />
            ))}
            {proposed.length > 0 && (
              <div role="row" aria-label="Proposed" className="gantt__row gantt__group">
                <div role="rowheader" className="gantt__left gantt__group-left">
                  Proposed<span className="gantt__group-note">pending review, not in the plan</span>
                </div>
                <div className="gantt__group-lane" />
              </div>
            )}
            {proposed.map((row) => (
              <ProposedTaskRow
                key={`${row.bar.proposalId}:${row.task.id}`}
                row={row}
                first={first}
                people={people}
              />
            ))}
            {unscheduled.length > 0 && (
              <div role="row" aria-label="Unscheduled" className="gantt__row gantt__group">
                <div role="rowheader" className="gantt__left gantt__group-left">
                  Unscheduled<span className="gantt__group-note">no planned dates</span>
                </div>
                <div className="gantt__group-lane" />
              </div>
            )}
            {unscheduled.map((row) => (
              <UnscheduledTaskRow
                key={row.task.id}
                row={row}
                first={first}
                people={people}
                baseline={baseline}
                selected={row.task.id === selected}
                drawing={
                  editing && {
                    days,
                    onPress: () => setSelected(row.task.id),
                    onDraw: (changes, top) => schedule(row.task, changes, top),
                  }
                }
                onOpen={onOpen && (() => onOpen(row.task))}
              />
            ))}
            <div
              className="gantt__overlay"
              aria-hidden="true"
              style={{ width: timelineWidth, height: bodyHeight }}
            >
              {days.map(
                (day, index) =>
                  day.nonWorking && (
                    <span
                      key={day.date}
                      className="gantt__off"
                      style={{ left: index * DAY_WIDTH, width: DAY_WIDTH }}
                    />
                  ),
              )}
              {showToday && (
                <span
                  className="gantt__today-line"
                  style={{ left: todayIndex * DAY_WIDTH + DAY_WIDTH / 2 - 1 }}
                />
              )}
            </div>
            <Dependencies
              svg={arrows}
              rows={rows}
              dependencies={dependencies}
              first={first}
              width={timelineWidth}
              height={bodyHeight}
              drawing={drag?.kind === 'link' ? drag : null}
            />
          </div>
        </div>
      </div>
      <p role="status" className="gantt__announce">
        {announced}
      </p>
    </div>
  )
}

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Where the timeline is scrolled to show the day at `index` with two days before it. */
function todayScroll(index: number): number {
  return Math.max(0, (index - 2) * DAY_WIDTH)
}

function weekdayOf(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
}

/** The months the days fall in, each with the index of its first day and how many days it has. */
function months(dates: readonly string[]): { date: string; index: number; length: number }[] {
  const result: { date: string; index: number; length: number }[] = []
  dates.forEach((date, index) => {
    const last = result.at(-1)
    if (last && last.date.slice(0, 7) === date.slice(0, 7)) last.length += 1
    else result.push({ date, index, length: 1 })
  })
  return result
}

const STATUS_WORDS: Record<GanttRow['task']['status'], string> = {
  'not-started': 'not started',
  'in-progress': 'in progress',
  'on-hold': 'on hold',
  done: 'done',
  cancelled: 'cancelled',
}

/** What a bar says to a screen reader: the task, its dates, why it is red, and if it is cancelled. */
function barLabel(row: GanttRow): string {
  const { task } = row
  const when = task.milestone
    ? `${task.milestone.variant === 'fixed-date' ? 'fixed-date' : 'floating'} milestone on ${formatDay(row.start, true)}`
    : `${formatDay(row.start, true)} to ${formatDay(row.finish, true)}`
  const red = row.red
    ? task.milestone
      ? ', in red: pushed past its date'
      : ', in red: a constraint is violated or its assigned people cannot do it in its time'
    : ''
  const cancelled = task.status === 'cancelled' ? ', cancelled' : ''
  return `${task.title}: ${when}${red}${cancelled}`
}

/** A task's cells in the table on the left: its title, its assigned people, its start and days. */
function TaskCells({
  task,
  depth,
  parent,
  start,
  people,
  onOpen,
}: {
  task: GanttRow['task']
  depth: number
  parent: boolean
  /** The first day it is drawn on, or null for an unscheduled task. */
  start: string | null
  people: PeopleById
  /** Opens the task dialog, if the Gantt can open it. */
  onOpen: (() => void) | undefined
}) {
  const assignees = task.assignees.map((id) => ({ id, name: people.get(id) }))
  return (
    <div className="gantt__left" style={{ paddingLeft: 16 + depth * 24 }}>
      <span role="cell" className={'gantt__title' + (parent ? ' gantt__title--parent' : '')}>
        {task.milestone ? (
          <span
            className={
              'gantt__diamond-icon' +
              (task.milestone.variant === 'floating' ? ' gantt__diamond-icon--floating' : '')
            }
            aria-hidden="true"
          />
        ) : (
          <span
            className={`gantt__status gantt__status--${task.status}`}
            title={STATUS_WORDS[task.status]}
            aria-hidden="true"
          />
        )}
        {onOpen ? (
          <button
            type="button"
            className="gantt__title-text gantt__title-button"
            aria-label={`Open ${task.title}`}
            onClick={onOpen}
          >
            {task.title}
          </button>
        ) : (
          <span className="gantt__title-text">{task.title}</span>
        )}
        {task.milestone ? (
          <span className="gantt__tag">
            {task.milestone.variant === 'fixed-date' ? 'fixed' : 'floating'}
          </span>
        ) : task.status === 'on-hold' ? (
          <span className="gantt__tag gantt__tag--hold">on hold</span>
        ) : task.aiShare ? (
          <span className="gantt__tag">AI {task.aiShare}%</span>
        ) : null}
      </span>
      <span role="cell" className="gantt__people">
        {assignees.length === 0 ? (
          <span className="gantt__none">—</span>
        ) : (
          assignees.map(({ id, name }) => (
            <span
              key={id}
              className="gantt__avatar"
              title={name ?? 'Someone who is not a member'}
              style={{ background: avatarColour(id) }}
            >
              {name ? name.slice(0, 2).toUpperCase() : '?'}
            </span>
          ))
        )}
      </span>
      <span role="cell" className="gantt__mono">
        {start === null ? <span className="gantt__none">—</span> : formatDay(start)}
      </span>
      <span role="cell" className="gantt__mono gantt__num">
        {task.milestone || task.durationWorkingDays === null ? (
          <span className="gantt__none">—</span>
        ) : (
          task.durationWorkingDays
        )}
      </span>
    </div>
  )
}

/** The bar of a task in the selected baseline, under its planned bar (FR-050). */
function BaselineBarOf({
  title,
  bar,
  name,
  first,
}: {
  title: string
  bar: BaselineBar
  name: string
  first: string
}) {
  const start = daysBetween(first, bar.start)
  const length = daysBetween(bar.start, bar.finish) + 1
  const label = `Baseline ${name} of ${title}: ${formatDay(bar.start, true)} to ${formatDay(bar.finish, true)}`
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-start={bar.start}
      data-finish={bar.finish}
      className="gantt__baseline"
      style={{ left: start * DAY_WIDTH + 4, width: length * DAY_WIDTH - 8 }}
    />
  )
}

/** What a row of the Gantt can be edited with, when the Gantt can be (SC-067). */
interface RowEditing {
  /** How far its bar is being dragged, in pixels; 0 when it is not. */
  dx: number
  /** Which end of its bar is being dragged, and how far in pixels; null when none is (#223). */
  resizing: { end: BarEnd; dx: number } | null
  /** Whether its bar can be dragged to other dates. */
  movable: boolean
  /** Whether its bar can be made longer or shorter by dragging an end (#223). */
  resizable: boolean
  onBarDown: (event: ReactPointerEvent<HTMLElement>) => void
  onEndDown: (end: BarEnd, event: ReactPointerEvent<HTMLElement>) => void
  onHandleDown: (event: ReactPointerEvent<HTMLElement>) => void
}

function TaskRow({
  row,
  first,
  people,
  baseline,
  editing,
  selected,
  onOpen,
}: {
  row: GanttRow
  first: string
  people: PeopleById
  baseline: string | null
  editing: RowEditing | undefined
  /** Whether it is the selected task (#228). */
  selected: boolean
  onOpen: (() => void) | undefined
}) {
  const { task } = row
  const start = daysBetween(first, row.start)
  const length = daysBetween(row.start, row.finish) + 1
  const cancelled = task.status === 'cancelled'

  return (
    <div
      role="row"
      aria-label={task.title}
      data-task-id={task.id}
      data-red={row.red}
      data-cancelled={cancelled}
      data-selected={selected}
      className={
        'gantt__row' +
        (row.red ? ' gantt__row--red' : '') +
        (cancelled ? ' gantt__row--cancelled' : '') +
        (selected ? ' gantt__row--selected' : '')
      }
    >
      <TaskCells
        task={task}
        depth={row.depth}
        parent={row.parent}
        start={row.start}
        people={people}
        onOpen={onOpen}
      />
      <div role="cell" className="gantt__lane">
        <Bar row={row} left={start * DAY_WIDTH} width={length * DAY_WIDTH} editing={editing} />
        {editing && editing.dx !== 0 && editing.movable && (
          <span
            role="status"
            className="gantt__drag-tip"
            style={{ left: (start + daysDragged(editing.dx, DAY_WIDTH)) * DAY_WIDTH }}
          >
            {formatDay(addDays(row.start, daysDragged(editing.dx, DAY_WIDTH)))}
          </span>
        )}
        {editing?.resizing && editing.resizable && editing.resizing.dx !== 0 && (
          <ResizeTip row={row} start={start} resizing={editing.resizing} />
        )}
        {editing && (
          <span
            // Pointer only: the task's editor adds and removes blockers from the keyboard.
            aria-hidden="true"
            title={`Drag to the task that waits for ${task.title}`}
            className="gantt__link-handle"
            style={{ left: handleLeft(row, start, length) }}
            onPointerDown={editing.onHandleDown}
          />
        )}
        {baseline !== null && row.baseline && (
          <BaselineBarOf title={task.title} bar={row.baseline} name={baseline} first={first} />
        )}
        {row.pending.map((bar) => (
          <PendingBarOf
            key={bar.proposalId}
            title={task.title}
            milestone={task.milestone !== null}
            bar={bar}
            first={first}
            people={people}
          />
        ))}
        {row.note && (
          <span
            className="gantt__note"
            style={{
              left: task.milestone
                ? start * DAY_WIDTH + DAY_WIDTH / 2 + DIAMOND + 12
                : (start + length) * DAY_WIDTH + 8,
            }}
          >
            {row.note}
          </span>
        )}
      </div>
    </div>
  )
}

/** What an unscheduled task's lane is drawn on with, when the Gantt can be edited (#228). */
interface LaneDrawing {
  days: readonly GanttDay[]
  /** Selects the task: the pointer was pressed on its lane. */
  onPress: () => void
  /** Saves what was drawn, from the row at `top`; resolves true once saved. */
  onDraw: (changes: TaskChanges, top: number) => Promise<boolean>
}

/**
 * An unscheduled task, below the scheduled ones: no bar, as it has no planned dates (FR-004). With
 * `drawing`, its lane is drawn on to give it dates, unless it is closed or a floating milestone
 * (#228).
 */
function UnscheduledTaskRow({
  row,
  first,
  people,
  baseline,
  selected,
  drawing,
  onOpen,
}: {
  row: UnscheduledRow
  first: string
  people: PeopleById
  baseline: string | null
  selected: boolean
  drawing: LaneDrawing | undefined
  onOpen: (() => void) | undefined
}) {
  const { task } = row
  const cancelled = task.status === 'cancelled'
  const mode = drawing ? drawMode(task) : null
  return (
    <div
      role="row"
      aria-label={task.title}
      data-task-id={task.id}
      data-unscheduled="true"
      data-red={row.red}
      data-cancelled={cancelled}
      data-selected={selected}
      className={
        'gantt__row' +
        (row.red ? ' gantt__row--red' : '') +
        (cancelled ? ' gantt__row--cancelled' : '') +
        (selected ? ' gantt__row--selected' : '')
      }
    >
      <TaskCells
        task={task}
        depth={0}
        parent={false}
        start={null}
        people={people}
        onOpen={onOpen}
      />
      <div role="cell" className="gantt__lane">
        {!row.pending.some((bar) => bar.start !== null) && (
          <span className="gantt__unscheduled">
            No planned dates{cancelled ? ', cancelled' : ''}
            {row.note ? ` · ${row.note}` : ''}
          </span>
        )}
        {drawing && mode && (
          <DrawLane
            mode={mode}
            title={task.title}
            days={drawing.days}
            dayWidth={DAY_WIDTH}
            onPress={drawing.onPress}
            onDraw={(changes, _span, top) => drawing.onDraw(changes, top)}
          />
        )}
        {baseline !== null && row.baseline && (
          <BaselineBarOf title={task.title} bar={row.baseline} name={baseline} first={first} />
        )}
        {row.pending.map((bar) => (
          <PendingBarOf
            key={bar.proposalId}
            title={task.title}
            milestone={task.milestone !== null}
            bar={bar}
            first={first}
            people={people}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * A task a proposal under review would create, after the live plan's rows: drawn only as pending,
 * as it is not in the plan, and not editable on the Gantt (SC-068, FR-073).
 */
function ProposedTaskRow({
  row,
  first,
  people,
}: {
  row: ProposedRow
  first: string
  people: PeopleById
}) {
  const { task, bar } = row
  return (
    <div
      role="row"
      aria-label={`${task.title}, proposed`}
      data-pending="true"
      className="gantt__row gantt__row--proposed"
    >
      <TaskCells
        task={task}
        depth={0}
        parent={false}
        start={bar.start}
        people={people}
        onOpen={undefined}
      />
      <div role="cell" className="gantt__lane">
        <PendingBarOf
          title={task.title}
          milestone={task.milestone !== null}
          bar={bar}
          first={first}
          people={people}
        />
      </div>
    </div>
  )
}

/** What a pending bar says beside it: `Proposed: 8 Mar, bob`. */
function pendingText(bar: PendingBar, people: PeopleById): string {
  const when =
    bar.start === null || bar.finish === null
      ? 'no planned dates'
      : bar.start === bar.finish
        ? formatDay(bar.start)
        : `${formatDay(bar.start)} – ${formatDay(bar.finish)}`
  const who =
    bar.assignees === null
      ? ''
      : bar.assignees.length === 0
        ? ', unassigned'
        : `, ${bar.assignees.map((id) => people.get(id) ?? 'someone who is not a member').join(', ')}`
  return `Proposed: ${when}${who}`
}

/**
 * A task as a proposal under review would make it: a dashed bar on the days it would lie on, with
 * what it says beside it, apart from the live bar (SC-068, FR-073). It takes no pointer, so the
 * live bar under it can still be edited.
 */
function PendingBarOf({
  title,
  milestone,
  bar,
  first,
  people,
}: {
  title: string
  milestone: boolean
  bar: PendingBar
  first: string
  people: PeopleById
}) {
  const text = pendingText(bar, people)
  const details = bar.lines.length > 0 ? `\n${bar.lines.join('\n')}` : ''
  if (bar.start === null || bar.finish === null) {
    return (
      <span
        role="img"
        aria-label={`Pending proposal for ${title}: no planned dates`}
        title={text + details}
        data-proposal-id={bar.proposalId}
        className="gantt__pending-text gantt__pending-text--alone"
      >
        {text}
      </span>
    )
  }
  const start = daysBetween(first, bar.start)
  const length = daysBetween(bar.start, bar.finish) + 1
  const label = milestone
    ? `Pending proposal for ${title}: milestone on ${formatDay(bar.start, true)}`
    : `Pending proposal for ${title}: ${formatDay(bar.start, true)} to ${formatDay(bar.finish, true)}`
  return (
    <>
      <span
        role="img"
        aria-label={label}
        title={text + details}
        data-start={bar.start}
        data-finish={bar.finish}
        data-proposal-id={bar.proposalId}
        className={'gantt__pending' + (milestone ? ' gantt__pending--milestone' : '')}
        style={{ left: start * DAY_WIDTH + 4, width: length * DAY_WIDTH - 8 }}
      />
      <span
        aria-hidden="true"
        className="gantt__pending-text"
        style={{ left: (start + length) * DAY_WIDTH + 4 }}
      >
        {text}
      </span>
    </>
  )
}

/** The day the grabbed end of a bar being resized would go to, beside that end (#223). */
function ResizeTip({
  row,
  start,
  resizing,
}: {
  row: GanttRow
  start: number
  resizing: { end: BarEnd; dx: number }
}) {
  const by = resizeDays(row, resizing.end, daysDragged(resizing.dx, DAY_WIDTH))
  const from = resizing.end === 'start' ? row.start : row.finish
  const offset = daysBetween(row.start, from) + by
  return (
    <span role="status" className="gantt__drag-tip" style={{ left: (start + offset) * DAY_WIDTH }}>
      {formatDay(addDays(from, by))}
    </span>
  )
}

/** Where the handle to draw a dependency from sits: just after the end of the bar. */
function handleLeft(row: GanttRow, start: number, length: number): number {
  if (row.task.milestone) return start * DAY_WIDTH + DAY_WIDTH / 2 + DIAMOND - 2
  // Clear of the bar's right end, which is grabbed to resize it (#223).
  return (start + length) * DAY_WIDTH - 2
}

function Bar({
  row,
  left,
  width,
  editing,
}: {
  row: GanttRow
  left: number
  width: number
  editing: RowEditing | undefined
}) {
  const { task } = row
  const label = barLabel(row)
  const common = {
    role: 'img',
    'aria-label': label,
    title: label,
    'data-start': row.start,
    'data-finish': row.finish,
    ...(editing && {
      'data-movable': editing.movable,
      onPointerDown: editing.onBarDown,
    }),
  }
  // A bar being dragged follows the pointer; it is saved, by whole days, when it is let go.
  const shift = editing?.movable ? editing.dx : 0
  if (task.milestone) {
    const variant = task.milestone.variant === 'floating' ? ' gantt__milestone--floating' : ''
    return (
      <span
        {...common}
        className={'gantt__milestone' + variant + (row.red ? ' gantt__milestone--red' : '')}
        style={{ left: left + DAY_WIDTH / 2 - 8 + shift }}
      />
    )
  }
  if (row.parent) {
    return (
      <span
        {...common}
        className={'gantt__parent' + (row.red ? ' gantt__parent--red' : '')}
        style={{ left: left + 4, width: width - 8 }}
      />
    )
  }
  // A bar being resized follows the pointer at its grabbed end, one day long at the least.
  const resizing = editing?.resizable ? editing.resizing : null
  const most = width - DAY_WIDTH
  const grow =
    resizing === null
      ? 0
      : resizing.end === 'start'
        ? -Math.min(resizing.dx, most)
        : Math.max(resizing.dx, -most)
  const style: CSSProperties = {
    left: left + 4 + shift + (resizing?.end === 'start' ? -grow : 0),
    width: width - 8 + grow,
  }
  return (
    <span
      {...common}
      className={
        'gantt__bar' +
        (task.status === 'on-hold' ? ' gantt__bar--hold' : '') +
        (row.red ? ' gantt__bar--red' : '') +
        (task.status === 'cancelled' ? ' gantt__bar--cancelled' : '')
      }
      style={style}
    >
      {!row.red && task.aiShare ? (
        <span className="gantt__ai" style={{ width: `${Math.min(task.aiShare, 100)}%` }} />
      ) : null}
      {editing?.resizable &&
        (['start', 'finish'] as const).map((end) => (
          <span
            key={end}
            // Pointer only: the task's editor changes the start and the duration from the keyboard.
            aria-hidden="true"
            data-resize={end}
            className={`gantt__resize gantt__resize--${end}`}
            onPointerDown={(event) => editing.onEndDown(end, event)}
          />
        ))}
    </span>
  )
}

/** Where a dependency's arrow leaves its blocker and reaches its task, in timeline pixels. */
function ends(row: GanttRow, index: number, first: string) {
  const start = daysBetween(first, row.start)
  const finish = daysBetween(first, row.finish)
  const middle = index * ROW_HEIGHT
  if (row.task.milestone) {
    const centre = start * DAY_WIDTH + DAY_WIDTH / 2
    const y = middle + ROW_HEIGHT / 2
    return { out: { x: centre + DIAMOND, y }, in: { x: centre - DIAMOND, y } }
  }
  const y = middle + BAR_TOP + BAR_HEIGHT / 2
  return {
    out: { x: (finish + 1) * DAY_WIDTH - 4, y },
    in: { x: start * DAY_WIDTH + 4, y },
  }
}

function Dependencies({
  svg,
  rows,
  dependencies,
  first,
  width,
  height,
  drawing,
}: {
  svg: RefObject<SVGSVGElement | null>
  rows: readonly GanttRow[]
  dependencies: readonly GanttDependency[]
  first: string
  width: number
  height: number
  /** A dependency being drawn, from a bar to the pointer. */
  drawing: { from: Point; to: Point } | null
}) {
  const index = new Map(rows.map((row, i) => [row.task.id, i]))
  return (
    <svg
      ref={svg}
      role="group"
      aria-label="Dependencies"
      className="gantt__arrows"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <marker
          id="gantt-arrow"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0 0L8 4L0 8z" className="gantt__arrowhead" />
        </marker>
        <marker
          id="gantt-arrow-red"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0 0L8 4L0 8z" className="gantt__arrowhead gantt__arrowhead--red" />
        </marker>
      </defs>
      {dependencies.map((dependency) => {
        const t = index.get(dependency.task)
        const b = index.get(dependency.blocker)
        if (t === undefined || b === undefined) return null
        const task = rows[t]!
        const blocker = rows[b]!
        const from = ends(blocker, b, first).out
        const to = ends(task, t, first).in
        const gap = (t > b ? t : t + 1) * ROW_HEIGHT
        return (
          <g
            key={`${dependency.task}<${dependency.blocker}`}
            role="img"
            aria-label={dependencyName(task, blocker, dependency)}
            data-red={dependency.red}
            data-cross-project={dependency.crossProject}
          >
            <path
              d={arrowPath(from, to, gap)}
              className={
                'gantt__arrow' +
                (dependency.red ? ' gantt__arrow--red' : '') +
                (dependency.crossProject ? ' gantt__arrow--cross-project' : '')
              }
              markerEnd={`url(#${dependency.red ? 'gantt-arrow-red' : 'gantt-arrow'})`}
            />
          </g>
        )
      })}
      {drawing && (
        <line
          x1={drawing.from.x}
          y1={drawing.from.y}
          x2={drawing.to.x}
          y2={drawing.to.y}
          className="gantt__arrow gantt__arrow--drawing"
          markerEnd="url(#gantt-arrow)"
        />
      )}
    </svg>
  )
}

/**
 * What a dependency's line says to a screen reader: which task is blocked by which, whether the
 * blocker is in another project (SC-066), and why it is red.
 */
function dependencyName(task: GanttRow, blocker: GanttRow, dependency: GanttDependency): string {
  const name = `${task.task.title} is blocked by ${blocker.task.title}`
  if (dependency.crossProject) {
    return (
      `${name}, of another project` +
      (dependency.red ? `, in red: it lies after the start of ${task.task.title}` : '')
    )
  }
  return name + (dependency.red ? ', in red: it pushes a fixed-date milestone' : '')
}

function Legend({
  baseline,
  crossProject,
  pending,
}: {
  baseline: string | null
  crossProject: boolean
  pending: boolean
}) {
  return (
    <ul className="gantt__legend" aria-label="Legend">
      <li>
        <span className="gantt__key gantt__key--planned" />
        Planned
      </li>
      {baseline !== null && (
        <li>
          <span className="gantt__key-baseline" />
          Baseline {baseline}
        </li>
      )}
      <li>
        <span className="gantt__key gantt__key--ai">
          <span />
        </span>
        AI share
      </li>
      <li>
        <span className="gantt__key gantt__key--hold" />
        On hold
      </li>
      <li>
        <span className="gantt__key gantt__key--cancelled" />
        Cancelled
      </li>
      <li>
        <span className="gantt__key gantt__key--red" />
        Violation (overload, pushed milestone, cross-project)
      </li>
      <li>
        <span className="gantt__key-parent" />
        Parent task, over its subtasks
      </li>
      <li>
        <span className="gantt__key-diamond" />
        Fixed milestone
      </li>
      <li>
        <span className="gantt__key-diamond gantt__key-diamond--floating" />
        Floating milestone
      </li>
      {pending && (
        <li>
          <span className="gantt__key-pending" />
          Pending proposal
        </li>
      )}
      {crossProject && (
        <li>
          <span className="gantt__key-cross-project" />
          Cross-project dependency
        </li>
      )}
    </ul>
  )
}
