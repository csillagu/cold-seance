import { asc, eq, inArray, sql } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { accounts, groupMembers, groupProjects, projectMembers } from '../db/schema.ts'
import type { Caller } from './caller.ts'
import type { Absence, CalendarService, Weekday } from './calendars.ts'
import { isDate } from './dates.ts'
import { ServiceError } from './errors.ts'
import type { ProjectRoleService } from './project-roles.ts'
import { isUuid } from './system-admins.ts'

/** One person's own calendar, as the calendar read answers it. */
export interface PersonCalendar {
  accountId: string
  username: string
  /** Their own days off, `YYYY-MM-DD`, earliest first (FR-039). */
  holidays: string[]
  /** Their absences, earliest first (FR-038). */
  absences: Absence[]
}

/** The calendars an AI agent reads through the MCP server (FR-227). */
export interface CalendarRead {
  /** The global calendar's weekend days, Monday first (FR-131). */
  weekendDays: Weekday[]
  /** The company holidays, `YYYY-MM-DD`, earliest first (FR-040). */
  holidays: string[]
  /** Each person's own calendar, in the order of their usernames. */
  calendars: PersonCalendar[]
}

/** What the calendar read is asked for, each value still unchecked. */
export interface CalendarQuery {
  /** The people who hold a role in this project, directly or through a group. */
  projectId?: unknown
  /** People named by username. */
  usernames?: unknown
  /** The first day of the range the dates are narrowed to, `YYYY-MM-DD`. */
  from?: unknown
  /** The last day of that range. */
  to?: unknown
}

const invalid = (message: string) => new ServiceError('invalid', message)

/**
 * The calendar read of an AI agent (SC-140, DD-039): the global calendar, and the own calendars
 * and absences of the people of a project or of people named by username (FR-227), so that an
 * agent can see which dates a proposal's tasks may not be moved to (FR-011) and when their people
 * are away. Each person's calendar is read through the calendar module, by its rule of who may
 * read it (FR-228): the person, system admins, and whoever can read a project the person can read.
 * It only reads.
 */
export class AgentCalendarService {
  readonly #db: Database
  readonly #calendars: CalendarService
  readonly #roles: ProjectRoleService

  constructor(db: Database, calendars: CalendarService, roles: ProjectRoleService) {
    this.#db = db
    this.#calendars = calendars
    this.#roles = roles
  }

  /**
   * The global calendar, and the own calendar and absences of everyone who holds a role in
   * `projectId`, directly or through a group, and of each person `usernames` names; the caller's
   * own when neither is given. With `from` or `to`, only the holidays, days off and absences that
   * fall in that range, either end open. Refused as invalid for a range or an argument that is not
   * one; as not visible for a project the caller cannot read (FR-017); as not found for a username
   * no account has; and as forbidden for a person whose calendar the caller may not read (FR-228).
   */
  async readCalendars(caller: Caller, query: CalendarQuery): Promise<CalendarRead> {
    const from = dateOf(query.from, 'from')
    const to = dateOf(query.to, 'to')
    if (from !== undefined && to !== undefined && from > to) {
      throw invalid('from must not be after to')
    }
    const people = new Map<string, string>()
    if (query.projectId !== undefined) {
      if (typeof query.projectId !== 'string' || !isUuid(query.projectId)) {
        throw invalid('projectId must be an id')
      }
      await this.#roles.permissions.require(caller, query.projectId, 'read')
      for (const person of await this.#peopleOf(query.projectId)) {
        people.set(person.id, person.username)
      }
    }
    if (query.usernames !== undefined) {
      if (!Array.isArray(query.usernames) || query.usernames.length === 0) {
        throw invalid('usernames must be a list of at least one username')
      }
      for (const username of query.usernames) {
        const person = await this.#accountNamed(username)
        people.set(person.id, person.username)
      }
    }
    if (query.projectId === undefined && query.usernames === undefined) {
      const [self] = isUuid(caller.accountId)
        ? await this.#db
            .select({ id: accounts.id, username: accounts.username })
            .from(accounts)
            .where(eq(accounts.id, caller.accountId))
        : []
      if (self) people.set(self.id, self.username)
    }

    const inRange = (date: string) =>
      (from === undefined || date >= from) && (to === undefined || date <= to)
    const global = await this.#calendars.globalCalendar(caller)
    const calendars: PersonCalendar[] = []
    const ordered = [...people].sort(([, a], [, b]) => a.localeCompare(b))
    for (const [accountId, username] of ordered) {
      const own = await this.#calendars.personalCalendarOf(caller, accountId)
      const absences = await this.#calendars.absencesOf(caller, accountId)
      calendars.push({
        accountId,
        username,
        holidays: own.holidays.filter(inRange),
        absences: absences.filter(
          (absence) =>
            (from === undefined || absence.to >= from) && (to === undefined || absence.from <= to),
        ),
      })
    }
    return { weekendDays: global.weekendDays, holidays: global.holidays.filter(inRange), calendars }
  }

  /** Everyone who holds a role in the project, directly or through a group, with their usernames. */
  async #peopleOf(projectId: string): Promise<{ id: string; username: string }[]> {
    const direct = this.#db
      .select({ accountId: projectMembers.accountId })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId))
    const throughGroups = this.#db
      .select({ accountId: groupMembers.accountId })
      .from(groupMembers)
      .innerJoin(groupProjects, eq(groupProjects.groupId, groupMembers.groupId))
      .where(eq(groupProjects.projectId, projectId))
    const ids = [
      ...new Set([...(await direct), ...(await throughGroups)].map((row) => row.accountId)),
    ]
    if (ids.length === 0) return []
    return this.#db
      .select({ id: accounts.id, username: accounts.username })
      .from(accounts)
      .where(inArray(accounts.id, ids))
      .orderBy(asc(accounts.username))
  }

  /** The account with the username, matched ignoring case as sign-in matches it. */
  async #accountNamed(username: unknown): Promise<{ id: string; username: string }> {
    if (typeof username !== 'string' || username.trim() === '') {
      throw invalid('usernames must be a list of usernames')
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
}

function dateOf(value: unknown, name: string): string | undefined {
  if (value === undefined) return undefined
  if (!isDate(value)) throw invalid(`${name} must be a date, YYYY-MM-DD`)
  return value
}
