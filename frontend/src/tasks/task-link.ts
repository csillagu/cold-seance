/*
 * A task's link to a task of another project (SC-133), as the REST API gives it, and the red it
 * brings to the views (SC-136, FR-218). Pure functions, so that the views and their tests share
 * them.
 */

import type { TaskStatus } from '../gantt/gantt-model.ts'

/** A task's link as `GET /tasks/{id}/link` and `GET /projects/{id}/task-links` give it. */
export interface ApiTaskLink {
  taskId: string
  /** The task of another project it is linked to; null when none the reader can read. */
  linkedTask: {
    id: string
    projectId: string
    title: string
    status: TaskStatus
    plannedStart: string | null
    plannedFinish: string | null
  } | null
  /** Whether both tasks are shown red: their planned starts or finishes differ (FR-218). */
  red: boolean
}

/** Why a linked task is red, in words, naming the task it is linked to and, if known, its project. */
export function linkNote(link: ApiTaskLink, projectName?: string): string {
  const title = link.linkedTask?.title ?? 'the linked task'
  const where = projectName ? ` in ${projectName}` : ''
  return `Dates differ from the linked task “${title}”${where}`
}

/**
 * The tasks the links make red, each with the note that says why, by task id. A link that is not
 * red, or whose other task the reader cannot read, makes nothing red.
 */
export function linkReds(
  links: readonly ApiTaskLink[],
  projectNames: ReadonlyMap<string, string> = new Map(),
): Map<string, string> {
  const reds = new Map<string, string>()
  for (const link of links) {
    if (!link.red || !link.linkedTask) continue
    reds.set(link.taskId, linkNote(link, projectNames.get(link.linkedTask.projectId)))
  }
  return reds
}
