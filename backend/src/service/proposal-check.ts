import { randomUUID } from 'node:crypto'
import type { Database, Transaction } from '../db/client.ts'
import { TaskAssignments } from './assignment.ts'
import type { AuditLogService } from './audit.ts'
import type { Caller } from './caller.ts'
import {
  type ApplicationContext,
  applyChanges,
  ChangeRefused,
  readTasks,
} from './proposal-application.ts'
import { differencesOf, newRedFlagsOf, type TaskDifference } from './proposal-preview.ts'
import type { ProjectRepositoryService } from './project-repositories.ts'
import type { ProjectRoleService } from './project-roles.ts'
import type { LocatedChange, Proposal, ProposalInput, ProposalService } from './proposals.ts'
import { detectRedFlags, type FoundFlag } from './red-flags.ts'
import { localToday, type Today } from './task-status.ts'
import type { ViewReadFilter } from './view-filter.ts'

/** A group of a checked proposal that would be refused, by the first change that would be. */
export interface RefusedGroup {
  /** The group, counted from 1, in the order the groups were given. */
  group: number
  /** The change that would be refused, counted from 1 within its group. */
  change: number
  /** Why, as the change made directly would be refused. */
  reason: string
  /**
   * Whether the group would be refused only together with the groups before it that would go
   * through, its changes being possible on the plan as it is now on their own.
   */
  together: boolean
}

/** What checking a proposal before it is created answers (FR-231). */
export interface ProposalCheck {
  /** Each group that would be refused, in the order the groups were given. */
  refusedGroups: RefusedGroup[]
  /**
   * Each task of the projects the proposal changes that the groups that would go through, or the
   * rescheduling they cause, would change, as a preview gives it (FR-072).
   */
  differences: TaskDifference[]
  /** Each red flag those groups would raise that the current plan does not, as a preview's. */
  newRedFlags: FoundFlag[]
}

/** Thrown to roll a transaction or a savepoint back once what was made in it has been read. */
class RolledBack extends Error {}

/**
 * The proposal check of the service layer (SC-142, DD-039): what a proposal would do if it were
 * created and previewed now, without creating it (FR-231). It refuses whatever creating the
 * proposal would refuse, by the proposal store's own checks (`validateProposal`). Then, in a
 * database transaction that is always rolled back, it makes each group's changes alone, each in a
 * savepoint rolled back at once, so that every group that would be refused is found, as the owner
 * asked (SRC-312). Then it makes the groups that went through, in order, together, each in a
 * savepoint, and a group refused only together with those before it is refused too and rolled
 * back. The changes are made as the caller, by the modules the preview makes them with (SC-011),
 * rescheduling and red flag detection included; the differences and new red flags are those of
 * the groups that went through.
 *
 * Nothing is ever committed: no proposal, no change to the plan, no red flag, no notification and
 * no entry in the audit log (FR-231), and nothing reaches GitHub.
 */
export class ProposalCheckService {
  readonly #db: Database
  readonly #proposals: ProposalService
  readonly #context: Omit<ApplicationContext, 'changes'>
  readonly #roles: ProjectRoleService
  readonly #assignments: TaskAssignments

  constructor(
    db: Database,
    proposals: ProposalService,
    audit: AuditLogService,
    roles: ProjectRoleService,
    filter: ViewReadFilter,
    projectRepositories: ProjectRepositoryService,
    today: Today = localToday,
  ) {
    this.#db = db
    this.#proposals = proposals
    this.#roles = roles
    this.#context = { audit, roles, filter, projectRepositories, today }
    this.#assignments = new TaskAssignments(roles)
  }

  /**
   * Checks the proposal `input`, as creating it would be given it, for the caller. Refused as
   * creating it would be refused (`ProposalService.validateProposal`); otherwise answers the groups
   * that would be refused, and the preview of the others.
   */
  async checkProposal(caller: Caller, input: ProposalInput): Promise<ProposalCheck> {
    let result: ProposalCheck | undefined
    try {
      await this.#db.transaction(async (tx) => {
        result = await this.#check(tx, caller, input)
        throw new RolledBack()
      })
    } catch (error) {
      if (!(error instanceof RolledBack)) throw error
    }
    if (!result) throw new Error('The check was not computed')
    return result
  }

  async #check(tx: Transaction, caller: Caller, input: ProposalInput): Promise<ProposalCheck> {
    const { located, changed } = await this.#proposals.validateProposal(tx, caller, input)
    const before = await readTasks(tx, this.#assignments, changed)
    const flagsBefore = await detectRedFlags(tx)

    const refused = new Map<number, RefusedGroup>()
    for (const [index, group] of located.entries()) {
      const refusal = await this.#attempt(tx, caller, group, index, false)
      if (refusal) refused.set(index, refusal)
    }
    const created = new Map<string, string>()
    for (const [index, group] of located.entries()) {
      if (refused.has(index)) continue
      const refusal = await this.#attempt(tx, caller, group, index, true, created)
      if (refusal) refused.set(index, refusal)
    }

    const after = await readTasks(tx, this.#assignments, changed)
    const flagsAfter = await detectRedFlags(tx)
    const readable = await this.#roles.readableProjects(caller.accountId, tx)
    return {
      refusedGroups: [...refused.values()].sort((a, b) => a.group - b.group),
      differences: differencesOf(before, after, created),
      newRedFlags: newRedFlagsOf(flagsBefore, flagsAfter, changed, readable),
    }
  }

  /**
   * Makes the group's changes in a savepoint, as the caller, and answers why it would be refused,
   * if it would be. With `keep`, a group that goes through is kept, and the ids of the tasks it
   * creates are added to `created`, by their keys; otherwise, and for a refused group, the
   * savepoint is rolled back.
   */
  async #attempt(
    tx: Transaction,
    caller: Caller,
    group: LocatedChange[],
    index: number,
    keep: boolean,
    created?: Map<string, string>,
  ): Promise<RefusedGroup | undefined> {
    try {
      await tx.transaction(async (savepoint) => {
        const made = await applyChanges(
          savepoint,
          asProposal(caller, group),
          this.#context,
          () => caller,
        )
        if (!keep) throw new RolledBack()
        for (const [key, id] of made) created?.set(key, id)
      })
    } catch (error) {
      if (error instanceof RolledBack) return undefined
      if (!(error instanceof ChangeRefused)) throw error
      return { group: index + 1, change: error.change + 1, reason: error.reason, together: keep }
    }
    return undefined
  }
}

/** A proposal of the one group, as making its changes needs it; it is never stored. */
function asProposal(caller: Caller, group: LocatedChange[]): Proposal {
  const now = new Date()
  return {
    id: randomUUID(),
    createdBy: caller.accountId,
    channel: caller.channel,
    title: null,
    createdAt: now,
    lastEditedAt: now,
    status: 'waiting',
    rejectedAt: null,
    rejectedBy: null,
    appliedAt: null,
    approvals: [],
    projectIds: [...new Set(group.map((change) => change.projectId))].sort(),
    groups: [
      {
        id: randomUUID(),
        changes: group.map(({ change, projectId }) => ({ ...change, id: randomUUID(), projectId })),
      },
    ],
  }
}
