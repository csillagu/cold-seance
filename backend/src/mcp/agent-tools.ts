import { TASK_STATUSES } from '../db/schema.ts'
import { account } from '../api/accounts.ts'
import { project } from '../api/projects.ts'
import { task } from '../api/tasks.ts'
import { DEFAULT_SOON_DAYS, MAX_SOON_DAYS } from '../service/agent-work.ts'
import { ServiceError } from '../service/errors.ts'
import { PROJECT_ROLES } from '../service/project-roles.ts'
import type { Services } from '../service/services.ts'
import { withPeople } from './people.ts'
import { idArgument, serializer, type ToolDefinition, uuid } from './tool.ts'

/** The services the agent's lookups call (DD-039). */
export type AgentToolServices = Pick<Services, 'agentReads' | 'projects'>

/** A related task as the lookups name it. */
const summary = {
  type: 'object',
  required: ['id', 'projectId', 'title', 'status'],
  properties: {
    id: uuid,
    projectId: uuid,
    title: { type: 'string' },
    status: { type: 'string', enum: [...TASK_STATUSES] },
  },
} as const

const identity = {
  type: 'object',
  required: ['account', 'projects'],
  properties: {
    account,
    projects: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name', 'role', 'canPropose'],
        properties: {
          id: uuid,
          name: { type: 'string' },
          role: { type: 'string', enum: [...PROJECT_ROLES] },
          canPropose: { type: 'boolean' },
        },
      },
    },
  },
} as const

const tasks = { type: 'array', items: task } as const

const work = {
  type: 'object',
  required: ['person', 'today', 'days', 'overdue', 'inProgress', 'startingSoon', 'blocked'],
  properties: {
    person: {
      type: 'object',
      required: ['accountId', 'username'],
      properties: { accountId: uuid, username: { type: 'string' } },
    },
    today: { type: 'string', format: 'date' },
    days: { type: 'integer' },
    overdue: tasks,
    inProgress: tasks,
    startingSoon: tasks,
    blocked: {
      type: 'array',
      items: {
        type: 'object',
        required: ['task', 'blockers'],
        properties: { task, blockers: { type: 'array', items: summary } },
      },
    },
  },
} as const

const taskDetail = {
  type: 'object',
  required: ['task', 'parent', 'subtasks', 'blockedBy', 'blocks', 'githubIssue'],
  properties: {
    task,
    parent: { ...summary, type: ['object', 'null'] },
    subtasks: { type: 'array', items: summary },
    blockedBy: { type: 'array', items: summary },
    blocks: { type: 'array', items: summary },
    githubIssue: {
      type: ['object', 'null'],
      required: ['repositoryId', 'owner', 'name', 'number'],
      properties: {
        repositoryId: uuid,
        owner: { type: 'string' },
        name: { type: 'string' },
        number: { type: 'integer' },
      },
    },
  },
} as const

const write = {
  identity: serializer(identity),
  projects: serializer({ type: 'array', items: project }),
  work: serializer(work),
  taskDetail: serializer(taskDetail),
  found: serializer({
    type: 'object',
    required: ['task'],
    properties: { task: { ...task, type: ['object', 'null'] } },
  }),
}

const PEOPLE_NOTE = ' `people` gives the username of each person the answer names, by account id.'

/**
 * The MCP server's lookups for an AI agent (SC-137, SC-138, SC-139): who the caller is, a
 * person's work, one task with its relations, the task of a GitHub issue, and a project search.
 * Each only reads, as the caller, so the same roles apply as everywhere (FR-068, FR-113).
 */
export function agentTools(services: AgentToolServices): ToolDefinition[] {
  const usernames = (ids: Iterable<string>) => services.agentReads.usernamesOf(ids)
  return [
    {
      tool: {
        name: 'whoami',
        description:
          'Tells you who you are: your account (id, username, whether you are a system admin), ' +
          'and each project you can read, by id and name, with your role there (directly or ' +
          'through a group) and whether you can create a proposal changing it (`canPropose`).',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
      },
      call: async (caller) => write.identity(await services.agentReads.identity(caller)),
    },
    {
      tool: {
        name: 'search_projects',
        description:
          'Searches the projects you can read for those whose name contains `text`, ignoring ' +
          "case and the spaces around it, as the REST API's `GET /api/projects/search` does.",
        inputSchema: {
          type: 'object',
          required: ['text'],
          properties: { text: { type: 'string', description: 'Part of the name' } },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) => {
        if (typeof args['text'] !== 'string') throw new ServiceError('invalid', 'text must be text')
        return write.projects(await services.projects.searchProjects(caller, args['text']))
      },
    },
    {
      tool: {
        name: 'my_work',
        description:
          "Lists a person's open tasks (those they are assigned to), across the projects you " +
          "can read: yours, or, given `username`, that person's. A task is listed in every " +
          'group it fits: `overdue` (its planned finish is before today, or it is not started ' +
          'and its planned start is), `inProgress`, `startingSoon` (not started, planned to ' +
          `start from today to \`days\` days after it, ${DEFAULT_SOON_DAYS} unless given) and ` +
          '`blocked` (one of its blockers is neither done nor cancelled; the blockers you can ' +
          'read are named). A task that fits no group, such as one with no dates or starting ' +
          'later, is left out.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          properties: {
            username: { type: 'string', description: 'Whose work; yours when not given' },
            days: {
              type: 'integer',
              minimum: 0,
              maximum: MAX_SOON_DAYS,
              description: `How many days ahead \`startingSoon\` looks; ${DEFAULT_SOON_DAYS} when not given`,
            },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) =>
        withPeople(
          write.work(
            await services.agentReads.work(caller, {
              username: args['username'],
              days: args['days'],
            }),
          ),
          usernames,
          'work',
        ),
    },
    {
      tool: {
        name: 'read_task',
        description:
          'Reads one task, as `GET /api/tasks/{taskId}` gives it, with its parent, its ' +
          'subtasks, the tasks that block it (`blockedBy`), the tasks it blocks (`blocks`), each ' +
          'by id, project, title and status, leaving out tasks of projects you cannot read, and ' +
          'its GitHub issue (repository owner, name and issue number), or null.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          required: ['taskId'],
          properties: { taskId: { ...uuid, description: 'The task, by id' } },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) =>
        withPeople(
          write.taskDetail(
            await services.agentReads.taskDetail(caller, idArgument(args['taskId'], 'taskId')),
          ),
          usernames,
          'task',
        ),
    },
    {
      tool: {
        name: 'find_task_by_issue',
        description:
          'Finds the task linked to a GitHub issue, given the repository as `owner` and `repo` ' +
          '(ignoring case) and the issue `number`. Answers `{ "task": <task> }`, or ' +
          '`{ "task": null }` when no task is linked to that issue or you cannot read its project.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          required: ['owner', 'repo', 'number'],
          properties: {
            owner: { type: 'string', description: "The repository's owner on GitHub" },
            repo: { type: 'string', description: "The repository's name" },
            number: { type: 'integer', minimum: 1, description: 'The issue number' },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) =>
        withPeople(
          write.found({
            task: await services.agentReads.taskOfIssue(caller, {
              owner: args['owner'],
              name: args['repo'],
              number: args['number'],
            }),
          }),
          usernames,
          'task',
        ),
    },
  ]
}
