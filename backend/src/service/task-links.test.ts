import { describe, expect, it } from 'vitest'
import { linkIsRed } from './task-links.ts'

// Whether two linked tasks are red (FR-218, SRC-304), as the task link module works it out.

const task = (
  plannedStart: string | null,
  plannedFinish: string | null,
  status: 'not-started' | 'in-progress' | 'done' | 'cancelled' = 'not-started',
) => ({ plannedStart, plannedFinish, status })

describe('linkIsRed', () => {
  it('is not red while both planned dates agree', () => {
    expect(linkIsRed(task('2027-03-01', '2027-03-05'), task('2027-03-01', '2027-03-05'))).toBe(
      false,
    )
  })

  it('is red when the starts differ, or the finishes do', () => {
    expect(linkIsRed(task('2027-03-01', '2027-03-05'), task('2027-03-02', '2027-03-05'))).toBe(true)
    expect(linkIsRed(task('2027-03-01', '2027-03-05'), task('2027-03-01', '2027-03-08'))).toBe(true)
  })

  it('counts a date against none as differing, and none against none as not', () => {
    expect(linkIsRed(task('2027-03-01', '2027-03-05'), task(null, null))).toBe(true)
    expect(linkIsRed(task(null, '2027-03-05'), task('2027-03-01', '2027-03-05'))).toBe(true)
    expect(linkIsRed(task(null, null), task(null, null))).toBe(false)
  })

  it('is never red while either task is cancelled', () => {
    const cancelled = task('2027-03-01', '2027-03-05', 'cancelled')
    expect(linkIsRed(cancelled, task('2027-04-01', '2027-04-05'))).toBe(false)
    expect(linkIsRed(task(null, null), cancelled)).toBe(false)
  })

  it('compares a done or started task like any other', () => {
    expect(
      linkIsRed(task('2027-03-01', '2027-03-05', 'done'), task('2027-03-08', '2027-03-12')),
    ).toBe(true)
    expect(
      linkIsRed(task('2027-03-01', '2027-03-05', 'in-progress'), task('2027-03-01', '2027-03-05')),
    ).toBe(false)
  })
})
