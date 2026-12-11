import { WEEKDAYS } from '../db/schema.ts'
import { repository } from '../api/project-repositories.ts'
import { task } from '../api/tasks.ts'
import type { Services } from '../service/services.ts'
import { withPeople } from './people.ts'
import { idArgument, serializer, type ToolDefinition, uuid } from './tool.ts'

/** The services the planning tools call (DD-039). */
export type PlanningToolServices = Pick<
  Services,
  'agentCalendars' | 'agentReads' | 'projectRepositories' | 'taskStatus'
>

const date = { type: 'string', format: 'date' } as const

/** The calendars as the calendar read answers them (FR-227). */
const calendars = {
  type: 'object',
  required: ['weekendDays', 'holidays', 'calendars'],
  properties: {
    weekendDays: { type: 'array', items: { type: 'string', enum: [...WEEKDAYS] } },
    holidays: { type: 'array', items: date },
    calendars: {
      type: 'array',
      items: {
        type: 'object',
        required: ['accountId', 'username', 'holidays', 'absences'],
        properties: {
          accountId: uuid,
          username: { type: 'string' },
          holidays: { type: 'array', items: date },
          absences: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'from', 'to'],
              properties: { id: uuid, from: date, to: date },
            },
          },
        },
      },
    },
  },
} as const

const write = {
  calendars: serializer(calendars),
  repositories: serializer({ type: 'array', items: repository }),
  task: serializer(task),
}

const PEOPLE_NOTE = ' `people` gives the username of each person the answer names, by account id.'

/**
 * The MCP server's tools that help an agent propose what will not be refused (SC-140): the
 * calendars that decide which dates a task may not be on, and the repositories a project's tasks
 * may be assigned to; and the one tool that changes the plan without a proposal, setting the
 * status of a task assigned to the caller, as a contributor may (SC-144, FR-235, FR-068).
 */
export function planningTools(services: PlanningToolServices): ToolDefinition[] {
  const usernames = (ids: Iterable<string>) => services.agentReads.usernamesOf(ids)
  return [
    {
      tool: {
        name: 'read_calendars',
        description:
          "Reads the calendars that decide which dates a task can be on. A task's planned " +
          'dates may not fall on a weekend day, a company holiday, or a day off of one of the ' +
          'people assigned to it; an absence does not refuse a date, but a task its assignee is ' +
          'absent on turns red. Answers the weekend days and company holidays, and, under ' +
          "`calendars`, each person's own days off (`holidays`) and absences: of everyone with " +
          'a role in `projectId`, directly or through a group; of the people `usernames` names; ' +
          'or yours, when neither is given. You can read the calendar of anyone who can read a ' +
          'project you can read. `from` and `to` keep only the dates and absences in that range.',
        inputSchema: {
          type: 'object',
          properties: {
            projectId: { ...uuid, description: "The project whose people's calendars to read" },
            usernames: {
              type: 'array',
              minItems: 1,
              items: { type: 'string' },
              description: 'People whose calendars to read, by username',
            },
            from: { ...date, description: 'The range starts on this day' },
            to: { ...date, description: 'The range ends on this day' },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) =>
        write.calendars(
          await services.agentCalendars.readCalendars(caller, {
            projectId: args['projectId'],
            usernames: args['usernames'],
            from: args['from'],
            to: args['to'],
          }),
        ),
    },
    {
      tool: {
        name: 'list_repositories',
        description:
          'Lists the repositories a project pulls issues from, by id, GitHub id, owner and ' +
          "name, as the REST API's `GET /api/projects/{projectId}/repositories` gives them. A " +
          "proposal's `assign-repository` change names one by its `id`.",
        inputSchema: {
          type: 'object',
          required: ['projectId'],
          properties: { projectId: { ...uuid, description: 'The project, by id' } },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
      },
      call: async (caller, args) =>
        write.repositories(
          await services.projectRepositories.listProjectRepositories(
            caller,
            idArgument(args['projectId'], 'projectId'),
          ),
        ),
    },
    {
      tool: {
        name: 'set_task_status',
        description:
          'Sets the status of a task assigned to you, directly, without a proposal: to ' +
          '`in-progress`, `on-hold` or `done`, if you are a contributor, read-write member or ' +
          'admin of its project. It cannot cancel a task, reopen a done one, or change a task ' +
          'not assigned to you: propose those. The same rules hold as for setting a status in ' +
          'the tool, such as not finishing a task before its blockers. Answers the task.' +
          PEOPLE_NOTE,
        inputSchema: {
          type: 'object',
          required: ['taskId', 'status'],
          properties: {
            taskId: { ...uuid, description: 'The task, by id' },
            status: { enum: ['in-progress', 'on-hold', 'done'], description: 'The new status' },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      },
      call: async (caller, args) =>
        withPeople(
          write.task(
            await services.taskStatus.setStatus(
              caller,
              idArgument(args['taskId'], 'taskId'),
              args['status'],
              { ownTask: true },
            ),
          ),
          usernames,
          'task',
        ),
    },
  ]
}
