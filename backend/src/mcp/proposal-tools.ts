import { conflicts } from '../api/proposal-conflicts.ts'
import { preview, previewBody, redFlagsBody } from '../api/proposal-preview.ts'
import { proposal } from '../api/proposals.ts'
import { ServiceError } from '../service/errors.ts'
import type { ProposalStatus } from '../service/proposals.ts'
import type { Services } from '../service/services.ts'
import { withPeople } from './people.ts'
import { proposalInputSchema, titleSchema } from './proposal-schema.ts'
import { idArgument, serializer, type ToolDefinition, uuid } from './tool.ts'

/** The services the proposal tools call (DD-039). */
export type ProposalToolServices = Pick<
  Services,
  | 'agentReads'
  | 'proposalCheck'
  | 'proposalConflicts'
  | 'proposalEdits'
  | 'proposalPreview'
  | 'proposals'
>

const STATUSES: readonly ProposalStatus[] = ['waiting', 'approved', 'rejected', 'expired']

const proposals = { type: 'array', items: proposal } as const

/** A proposal read whole: the proposal, its live preview and its conflicts (FR-230). */
const proposalDetail = {
  type: 'object',
  required: ['proposal', 'preview', 'previewRefusal', 'conflicts'],
  properties: {
    proposal,
    preview: { ...preview, type: ['object', 'null'] },
    previewRefusal: { type: ['string', 'null'] },
    conflicts: conflicts.properties.conflicts,
  },
} as const

/** What checking a proposal answers (FR-231). */
const check = {
  type: 'object',
  required: ['refusedGroups', 'differences', 'newRedFlags'],
  properties: {
    refusedGroups: {
      type: 'array',
      items: {
        type: 'object',
        required: ['group', 'change', 'reason', 'together'],
        properties: {
          group: { type: 'integer' },
          change: { type: 'integer' },
          reason: { type: 'string' },
          together: { type: 'boolean' },
        },
      },
    },
    differences: preview.properties.differences,
    newRedFlags: preview.properties.newRedFlags,
  },
} as const

const write = {
  proposals: serializer(proposals),
  proposal: serializer(proposal),
  detail: serializer(proposalDetail),
  check: serializer(check),
}

const PEOPLE_NOTE = ' `people` gives the username of each person the answer names, by account id.'

/** The statuses a list is narrowed to, as `status` gives them; all for none. */
function statusesOf(value: unknown): ReadonlySet<ProposalStatus> | undefined {
  if (value === undefined) return undefined
  const statuses = Array.isArray(value)
    ? value.flatMap((item: unknown) => STATUSES.filter((status) => status === item))
    : []
  if (!Array.isArray(value) || value.length === 0 || statuses.length !== value.length) {
    throw new ServiceError('invalid', `status must be a list of ${STATUSES.join(', ')}`)
  }
  return new Set(statuses)
}

/**
 * The MCP server's tools that follow proposals after they are made (SC-141), check one before it
 * is made (SC-142) and rename one (SC-143). Each calls the service layer as the caller, so the same
 * roles and rules hold as through the REST API (FR-113, FR-115). Only the rename writes, and it
 * changes nothing in the plan (FR-068, FR-234).
 */
export function proposalTools(services: ProposalToolServices): ToolDefinition[] {
  const usernames = (ids: Iterable<string>) => services.agentReads.usernamesOf(ids)
  return [
    {
      tool: {
        name: 'list_proposals',
        description:
          'Lists proposals, oldest first: given `projectId`, those that change that project, as ' +
          "the REST API's `GET /api/projects/{projectId}/proposals` gives them; otherwise the " +
          'ones you created. Only proposals you can read are listed: those changing only ' +
          'projects you have a role in. `status` keeps only the proposals in one of those ' +
          'statuses: `waiting` for review, `approved` (and applied), `rejected`, `expired`.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          properties: {
            projectId: { ...uuid, description: 'The project; your own proposals when not given' },
            status: {
              type: 'array',
              minItems: 1,
              items: { enum: [...STATUSES] },
              description: 'Only the proposals in one of these statuses',
            },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) => {
        const statuses = statusesOf(args['status'])
        const all =
          args['projectId'] === undefined
            ? await services.proposals.listOwnProposals(caller)
            : await services.proposals.listProposals(
                caller,
                idArgument(args['projectId'], 'projectId'),
              )
        const shown = statuses ? all.filter((each) => statuses.has(each.status)) : all
        return withPeople(write.proposals(shown), usernames, 'proposals')
      },
    },
    {
      tool: {
        name: 'read_proposal',
        description:
          'Reads one proposal: `proposal`, as `GET /api/proposals/{proposalId}` gives it, with ' +
          'its status and the approvals of its parts; `preview`, its live preview against the ' +
          'plan as it is now, as `GET /api/proposals/{proposalId}/preview` gives it, for a ' +
          'proposal waiting for review, otherwise null; `previewRefusal`, why the preview ' +
          'could not be made, when one of its changes cannot be made on the plan as it is now, ' +
          'otherwise null; and `conflicts`, its changes that conflict with edits made to the ' +
          'plan since, as `GET /api/proposals/{proposalId}/conflicts` gives them.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          required: ['proposalId'],
          properties: { proposalId: { ...uuid, description: 'The proposal, by id' } },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) => {
        const proposalId = idArgument(args['proposalId'], 'proposalId')
        const read = await services.proposals.getProposal(caller, proposalId)
        let shown = null
        let previewRefusal: string | null = null
        if (read.status === 'waiting') {
          try {
            shown = previewBody(await services.proposalPreview.previewProposal(caller, proposalId))
          } catch (error) {
            if (!(error instanceof ServiceError) || error.kind !== 'conflict') throw error
            previewRefusal = error.message
          }
        }
        const found = await services.proposalConflicts.conflictsOf(caller, proposalId)
        return withPeople(
          write.detail({
            proposal: read,
            preview: shown,
            previewRefusal,
            conflicts: found.conflicts,
          }),
          usernames,
          'proposal',
        )
      },
    },
    {
      tool: {
        name: 'check_proposal',
        description:
          'Checks a proposal before you create it, storing nothing: no proposal, no change to ' +
          'the plan, no notification, no audit log entry. It takes the same arguments as ' +
          '`create_proposal`, and is refused as creating it would be. Otherwise it answers ' +
          '`refusedGroups`: each group whose changes could not be made on the plan as it is now, ' +
          'by its number and that of the change refused (both from 1) and why; `together` is ' +
          'true for a group that would go through alone but not together with the groups ' +
          'before it. Each group is tried on its own first. `differences` and `newRedFlags` are ' +
          "the preview of the other groups, as a proposal's preview gives them; a task a " +
          'create-task change creates has an id of the check alone.',
        inputSchema: proposalInputSchema,
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) => {
        const result = await services.proposalCheck.checkProposal(caller, {
          groups: args['groups'],
          title: args['title'],
        })
        return withPeople(
          write.check({
            refusedGroups: result.refusedGroups,
            differences: result.differences,
            newRedFlags: redFlagsBody(result.newRedFlags),
          }),
          usernames,
          'check',
        )
      },
    },
    {
      tool: {
        name: 'rename_proposal',
        description:
          'Renames a proposal waiting for review: `title` is its new title, or null to remove it. ' +
          'Only the read-write members and admins of every project it changes can rename it. A ' +
          "rename is an edit: it changes nothing in the plan, starts the proposal's 24 hours " +
          'again, and asks each project to approve it again. Answers the proposal.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          required: ['proposalId', 'title'],
          properties: {
            proposalId: { ...uuid, description: 'The proposal, by id' },
            title: titleSchema,
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      },
      call: async (caller, args) => {
        const proposalId = idArgument(args['proposalId'], 'proposalId')
        if (args['title'] === undefined) {
          throw new ServiceError('invalid', 'title is the new title, or null to remove it')
        }
        return withPeople(
          write.proposal(
            await services.proposalEdits.renameProposal(caller, proposalId, args['title']),
          ),
          usernames,
          'proposal',
        )
      },
    },
  ]
}
