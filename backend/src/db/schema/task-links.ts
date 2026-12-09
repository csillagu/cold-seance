import { sql } from 'drizzle-orm'
import { check, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { tasks } from './core.ts'

/**
 * The links between a task and a task of another project (FR-217, SC-133): each link held twice,
 * once from each of its two tasks, so that a task, as the key, is in at most one link, and finds
 * it in one lookup. `linked_task_id` is the task at the other end, which holds the same link the
 * other way round; it is unique too, so no task is the other end of two links. The task link
 * module writes and deletes both rows of a link together. A link puts no constraint between its
 * tasks (SRC-300): nothing reads it to schedule, move or finish anything.
 */
export const taskLinks = pgTable(
  'task_links',
  {
    taskId: uuid('task_id')
      .primaryKey()
      .references(() => tasks.id),
    linkedTaskId: uuid('linked_task_id')
      .notNull()
      .references(() => tasks.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('task_links_linked_task_id_key').on(table.linkedTaskId),
    check('task_links_not_self', sql`${table.taskId} <> ${table.linkedTaskId}`),
  ],
)
