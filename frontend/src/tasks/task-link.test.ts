import { describe, expect, it } from 'vitest'
import { type ApiTaskLink, linkNote, linkReds } from './task-link.ts'

// The red a link brings to the views (SC-136, FR-218).

const link = (taskId: string, red: boolean, title = 'B1', projectId = 'borealis'): ApiTaskLink => ({
  taskId,
  linkedTask: {
    id: `${taskId}-other`,
    projectId,
    title,
    status: 'not-started',
    plannedStart: '2027-03-08',
    plannedFinish: '2027-03-12',
  },
  red,
})

describe('linkReds', () => {
  it('makes red the tasks whose links are red, with a note naming the linked task', () => {
    const reds = linkReds(
      [link('A1', true), link('A2', false)],
      new Map([['borealis', 'Borealis']]),
    )
    expect([...reds]).toEqual([['A1', 'Dates differ from the linked task “B1” in Borealis']])
  })

  it('makes nothing red for a link the reader cannot see', () => {
    expect(linkReds([{ taskId: 'A1', linkedTask: null, red: false }]).size).toBe(0)
  })
})

describe('linkNote', () => {
  it('leaves the project out when its name is not known', () => {
    expect(linkNote(link('A1', true))).toBe('Dates differ from the linked task “B1”')
  })
})
