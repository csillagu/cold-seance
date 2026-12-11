import { MILESTONE_VARIANTS, PROPOSABLE_STATUSES } from '../db/schema.ts'
import { eligibility, fieldProperties } from '../api/tasks.ts'
import { NEW_TASK_KEY_MAX_LENGTH, PROPOSAL_TITLE_MAX_LENGTH } from '../service/proposals.ts'

const uuid = { type: 'string', format: 'uuid' } as const
const date = { type: 'string', format: 'date' } as const
const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: 'null' }] })

/** The REST API's description of a task field, which the MCP schema gives too. */
const describe = (schema: object): string | undefined =>
  'description' in schema && typeof schema.description === 'string' ? schema.description : undefined

/** A task a change names: an existing task by its id, or one its group creates, by its key. */
const taskRef = {
  description:
    '`{ "taskId": <id> }` for an existing task, or `{ "newTask": <key> }` for a task a ' +
    'create-task change of the same group creates',
  oneOf: [
    {
      type: 'object',
      required: ['taskId'],
      properties: { taskId: uuid },
      additionalProperties: false,
    },
    {
      type: 'object',
      required: ['newTask'],
      properties: { newTask: { type: 'string', minLength: 1, maxLength: NEW_TASK_KEY_MAX_LENGTH } },
      additionalProperties: false,
    },
  ],
}

/**
 * The fields a change can give a task, with the types the task service takes (FR-154): the
 * descriptions are the REST API's, the types are added so that a client can check its arguments.
 */
const fields = {
  type: 'object',
  description:
    'The fields a task is created or changed with; a field left out is left as it is. Dates are ' +
    "YYYY-MM-DD and must not fall on one of the task's non-working days.",
  properties: {
    title: { ...fieldProperties.title, minLength: 1 },
    description: fieldProperties.description,
    plannedStart: { description: describe(fieldProperties.plannedStart), ...nullable(date) },
    plannedFinish: { description: describe(fieldProperties.plannedFinish), ...nullable(date) },
    durationWorkingDays: {
      description: describe(fieldProperties.durationWorkingDays),
      ...nullable({ type: 'integer', minimum: 1 }),
    },
    effort: nullable({ type: 'number', minimum: 0 }),
    aiShare: {
      description: describe(fieldProperties.aiShare),
      ...nullable({ type: 'number', minimum: 0, maximum: 100 }),
    },
    personLoad: {
      description: describe(fieldProperties.personLoad),
      ...nullable({ type: 'number', minimum: 0 }),
    },
    milestone: {
      description: describe(fieldProperties.milestone),
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          required: ['variant', 'date'],
          properties: { variant: { const: MILESTONE_VARIANTS[0] }, date },
          additionalProperties: false,
        },
        {
          type: 'object',
          required: ['variant'],
          properties: { variant: { const: MILESTONE_VARIANTS[1] } },
          additionalProperties: false,
        },
      ],
    },
    eligibility,
    assignees: {
      description: describe(fieldProperties.assignees),
      type: 'array',
      items: uuid,
      uniqueItems: true,
    },
    loadOverrides: {
      description: describe(fieldProperties.loadOverrides),
      type: 'object',
      propertyNames: { format: 'uuid' },
      additionalProperties: { type: 'number', minimum: 0 },
    },
  },
  additionalProperties: false,
}

/** A change of one kind: `{ "kind": <kind>, ... }` with exactly what that kind has. */
const kind = (
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[] = Object.keys(properties),
) => ({
  type: 'object',
  description,
  required: ['kind', ...required],
  properties: { kind: { const: name }, ...properties },
  additionalProperties: false,
})

/**
 * Every kind of change a proposal can hold (FR-205), each with what it has (FR-232). It must list
 * the kinds `PROPOSAL_CHANGE_KINDS` lists; a unit test holds them to it.
 */
export const changeSchemas = [
  kind('create-task', 'Creates a task in a project, named within its group by `key`', {
    key: { type: 'string', minLength: 1, maxLength: NEW_TASK_KEY_MAX_LENGTH },
    projectId: uuid,
    fields: { ...fields, required: ['title'] },
  }),
  kind('update-task', "Changes a task's fields", {
    task: taskRef,
    fields: { ...fields, minProperties: 1 },
  }),
  kind('set-parent', 'Makes the task a subtask of `parent`, or of none for null', {
    task: taskRef,
    parent: { anyOf: [taskRef, { type: 'null' }] },
  }),
  kind('add-blocker', 'Makes the task blocked by `blocker`', { task: taskRef, blocker: taskRef }),
  kind('remove-blocker', 'Stops the task being blocked by `blocker`', {
    task: taskRef,
    blocker: taskRef,
  }),
  kind('set-status', "Sets the task's status", {
    task: taskRef,
    status: { enum: [...PROPOSABLE_STATUSES] },
  }),
  kind('cancel-task', 'Cancels the task', { task: taskRef }),
  kind('assign-repository', 'Assigns the task to a repository its project pulls issues from', {
    task: taskRef,
    repositoryId: { ...uuid, description: 'The repository, by the id `list_repositories` gives' },
  }),
  kind('link-task', 'Links the task to `linkedTask`, a task of another project', {
    task: taskRef,
    linkedTask: taskRef,
  }),
  kind('unlink-task', "Removes the task's link to a task of another project", { task: taskRef }),
]

/** The groups of changes of a proposal, each kept, edited or dropped as one (DD-023). */
export const groupsSchema = {
  type: 'array',
  minItems: 1,
  description:
    'The groups of changes, each kept, edited or dropped as one: `[{ "changes": [<change>, ...] ' +
    '}, ...]`. A change names a task a create-task change creates only in the same group.',
  items: {
    type: 'object',
    required: ['changes'],
    properties: { changes: { type: 'array', minItems: 1, items: { oneOf: changeSchemas } } },
    additionalProperties: false,
  },
}

/** A proposal's title, given when it is created (FR-233), or null for none. */
export const titleSchema = {
  anyOf: [{ type: 'string', minLength: 1, maxLength: PROPOSAL_TITLE_MAX_LENGTH }, { type: 'null' }],
  description: `The proposal's title, at most ${PROPOSAL_TITLE_MAX_LENGTH} characters; none if left out or null`,
}

/**
 * The input of the tools that create and check a proposal (FR-232): its groups, each change in the
 * shape of its kind, and its title. The service layer still decides what is valid (FR-115).
 */
export const proposalInputSchema = {
  type: 'object' as const,
  required: ['groups'],
  properties: { groups: groupsSchema, title: titleSchema },
  additionalProperties: false,
}
