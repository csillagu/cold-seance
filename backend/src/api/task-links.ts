import type { FastifyPluginAsync } from 'fastify'
import { TASK_STATUSES } from '../db/schema.ts'
import type { RouteGroupOptions } from './api.ts'
import { callerOf } from './caller.ts'

const date = { type: ['string', 'null'], format: 'date' } as const

/** A task's link to a task of another project as the routes send it (SC-133). */
export const taskLink = {
  type: 'object',
  required: ['taskId', 'linkedTask', 'red'],
  properties: {
    taskId: { type: 'string', format: 'uuid' },
    linkedTask: {
      type: ['object', 'null'],
      description:
        'The task of another project this one is linked to; null when it is linked to none, or to a task of a project you cannot read',
      required: ['id', 'projectId', 'title', 'status', 'plannedStart', 'plannedFinish'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        projectId: { type: 'string', format: 'uuid' },
        title: { type: 'string' },
        status: { type: 'string', enum: [...TASK_STATUSES] },
        plannedStart: { ...date, description: 'Its planned start, or null when it has none' },
        plannedFinish: { ...date, description: 'Its planned finish, or null when it has none' },
      },
    },
    red: {
      type: 'boolean',
      description:
        'Whether both tasks are shown in red: their planned starts or planned finishes differ, a date differing from none, and neither is cancelled. Always false without a linked task.',
    },
  },
} as const

const taskParams = {
  type: 'object',
  required: ['taskId'],
  properties: { taskId: { type: 'string', format: 'uuid' } },
} as const

const reply = { 200: taskLink } as const

/**
 * The routes of a task's link to a task of another project (SC-133, SC-026): read it, make it, and
 * remove it. They only translate the request; the task link service decides what is allowed
 * (DD-039).
 */
export const taskLinkRoutes: FastifyPluginAsync<RouteGroupOptions> = async (
  group,
  { services },
) => {
  group.get<{ Params: { taskId: string } }>(
    '/:taskId/link',
    {
      schema: {
        description:
          "The task's link to a task of another project, for anyone with a role in its project. The link shows only to someone who can read both projects.",
        params: taskParams,
        response: reply,
      },
    },
    async (request) => services.taskLinks.getLink(callerOf(request), request.params.taskId),
  )

  group.put<{ Params: { taskId: string }; Body: { linkedTaskId: string } }>(
    '/:taskId/link',
    {
      schema: {
        description:
          "Links the task to a task of another project. Needs the read-write role in the task's project and read access to the other's; the other project is not asked. Refused if either task is a milestone or is linked already.",
        params: taskParams,
        body: {
          type: 'object',
          required: ['linkedTaskId'],
          properties: {
            linkedTaskId: {
              type: 'string',
              description: 'The task of another project to link this one to',
            },
          },
          additionalProperties: false,
        },
        response: reply,
      },
    },
    async (request) =>
      services.taskLinks.link(callerOf(request), request.params.taskId, request.body.linkedTaskId),
  )

  group.delete<{ Params: { taskId: string } }>(
    '/:taskId/link',
    {
      schema: {
        description:
          "Removes the task's link, from either of its two tasks. Needs the read-write role in the task's project and read access to the other task's.",
        params: taskParams,
        response: reply,
      },
    },
    async (request) => services.taskLinks.unlink(callerOf(request), request.params.taskId),
  )
}

/**
 * The links of every task of a project, in one request (SC-026), for the views that mark linked
 * tasks red: a project's Gantt and Kanban. The task link service decides what is allowed (DD-039).
 */
export const projectTaskLinkRoutes: FastifyPluginAsync<RouteGroupOptions> = async (
  group,
  { services },
) => {
  group.get<{ Params: { projectId: string } }>(
    '/:projectId/task-links',
    {
      schema: {
        description:
          'The links of the tasks of the project that are linked to a task of a project you can read, in the order the tasks were created, each as GET /tasks/{taskId}/link answers it, for anyone with a role in the project.',
        params: {
          type: 'object',
          required: ['projectId'],
          properties: { projectId: { type: 'string', format: 'uuid' } },
        },
        response: { 200: { type: 'array', items: taskLink } },
      },
    },
    async (request) => services.taskLinks.listLinks(callerOf(request), request.params.projectId),
  )
}
