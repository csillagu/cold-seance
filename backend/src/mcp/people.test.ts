import { describe, expect, it } from 'vitest'
import { peopleNamedIn, withPeople } from './people.ts'

describe('peopleNamedIn', () => {
  it('finds the people under every person key, at any depth, each once', () => {
    const answer = {
      tasks: [
        {
          id: 'task',
          projectId: 'project',
          eligibility: { all: ['a', { any: ['b', 'c'] }] },
          assignees: ['a'],
          loadOverrides: { d: 50 },
          withoutReadAccess: ['c'],
        },
      ],
      notifications: [{ detail: { accountId: 'e', requestedBy: { accountId: 'f' } } }],
      proposal: {
        createdBy: 'g',
        rejectedBy: null,
        approvals: [{ approvedBy: 'h', projectId: 'project' }],
        groups: [{ changes: [{ fields: { assignees: ['i'] }, task: { taskId: 'task' } }] }],
      },
    }
    expect([...peopleNamedIn(answer)].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'])
  })
})

describe('withPeople', () => {
  const usernames = async (ids: Iterable<string>) => {
    const known = new Map([
      ['a', 'alice'],
      ['b', 'bob'],
      ['z', 'zoe'],
    ])
    return new Map([...ids].flatMap((id) => (known.has(id) ? [[id, known.get(id) ?? '']] : [])))
  }

  it('adds the map of the people an object answer names, and no one else', async () => {
    const json = JSON.stringify({ tasks: [{ assignees: ['b', 'a', 'unknown'] }] })
    expect(JSON.parse(await withPeople(json, usernames, 'plan'))).toEqual({
      tasks: [{ assignees: ['b', 'a', 'unknown'] }],
      people: { a: 'alice', b: 'bob' },
    })
  })

  it('puts a list answer under its key, beside the map', async () => {
    const json = JSON.stringify([{ detail: { accountId: 'a' } }])
    expect(JSON.parse(await withPeople(json, usernames, 'notifications'))).toEqual({
      notifications: [{ detail: { accountId: 'a' } }],
      people: { a: 'alice' },
    })
  })
})
