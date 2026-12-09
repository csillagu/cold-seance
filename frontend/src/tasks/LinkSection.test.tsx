import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, type FakeAnswer, type FakeRequest } from '../test/fetch.ts'
import { LinkSection } from './LinkSection.tsx'
import type { ApiTaskLink } from './task-link.ts'

const APOLLO = '00000000-0000-4000-8000-000000000001'
const BOREALIS = '00000000-0000-4000-8000-000000000002'
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const M = '00000000-0000-4000-8000-0000000000f1'

const B_TASK = {
  id: B,
  projectId: BOREALIS,
  title: 'B1',
  status: 'not-started' as const,
  plannedStart: '2027-03-08',
  plannedFinish: '2027-03-12',
}

const ALREADY: FakeAnswer = {
  status: 409,
  body: { statusCode: 409, error: 'Conflict', message: 'That task is already linked to a task' },
}

/**
 * A fake API in which task A of Apollo is linked as `held` says, Borealis holds task B1 and
 * milestone M, and linking is applied, or refused with `refusal`.
 */
function serve(held: { link: ApiTaskLink }, refusal?: FakeAnswer) {
  const requests: FakeRequest[] = fakeApi((method, path) => {
    if (method === 'GET' && path === `/api/tasks/${A}/link`) return { status: 200, body: held.link }
    if (method === 'GET' && path === '/api/projects') {
      return {
        status: 200,
        body: [
          { id: APOLLO, name: 'Apollo' },
          { id: BOREALIS, name: 'Borealis' },
        ],
      }
    }
    if (method === 'GET' && path === `/api/projects/${BOREALIS}/tasks`) {
      return {
        status: 200,
        body: [
          { ...B_TASK, milestone: null },
          { id: M, projectId: BOREALIS, title: 'M', milestone: { variant: 'floating' } },
        ],
      }
    }
    if (refusal) return refusal
    if (method === 'PUT' && path === `/api/tasks/${A}/link`) {
      held.link = { taskId: A, linkedTask: B_TASK, red: true }
      return { status: 200, body: held.link }
    }
    if (method === 'DELETE' && path === `/api/tasks/${A}/link`) {
      held.link = { taskId: A, linkedTask: null, red: false }
      return { status: 200, body: held.link }
    }
    return { status: 404, body: { statusCode: 404, error: 'Not Found', message: 'Not found' } }
  })
  return requests
}

function renderSection() {
  render(
    <MemoryRouter>
      <LinkSection task={{ id: A, projectId: APOLLO }} />
    </MemoryRouter>,
  )
}

const section = () => screen.getByRole('region', { name: 'Linked task' })
const changes = (requests: FakeRequest[]) => requests.filter((r) => r.method !== 'GET')

afterEach(() => vi.unstubAllGlobals())

describe('the task link editor (SC-135)', () => {
  it('links the task to a task of another project, offering no milestone, and shows it red (SC-136)', async () => {
    const requests = serve({ link: { taskId: A, linkedTask: null, red: false } })
    renderSection()
    expect(await screen.findByText('Not linked to a task of another project.')).toBeInTheDocument()
    const project = screen.getByRole('combobox', { name: 'Project' })
    // Only another project is offered: the task's own is not.
    expect(within(project).queryByRole('option', { name: 'Apollo' })).toBeNull()
    fireEvent.change(project, { target: { value: BOREALIS } })
    const target = screen.getByRole('combobox', { name: 'Task to link to' })
    await within(target).findByRole('option', { name: 'B1' })
    expect(within(target).queryByRole('option', { name: 'M' })).toBeNull()
    fireEvent.change(target, { target: { value: B } })
    fireEvent.click(screen.getByRole('button', { name: 'Link' }))

    expect(await screen.findByRole('link', { name: 'B1' })).toHaveAttribute('href', `/tasks/${B}`)
    expect(changes(requests)).toEqual([
      { method: 'PUT', path: `/api/tasks/${A}/link`, body: { linkedTaskId: B } },
    ])
    expect(section()).toHaveClass('task-link--red')
    expect(section()).toHaveTextContent('in Borealis, planned 8 Mar 2027 to 12 Mar 2027')
    expect(section()).toHaveTextContent('Dates differ from the linked task “B1” in Borealis')
  })

  it('removes the link', async () => {
    const requests = serve({ link: { taskId: A, linkedTask: B_TASK, red: false } })
    renderSection()
    await screen.findByRole('link', { name: 'B1' })
    expect(section()).not.toHaveClass('task-link--red')
    fireEvent.click(screen.getByRole('button', { name: 'Remove link' }))
    expect(await screen.findByText('Not linked to a task of another project.')).toBeInTheDocument()
    expect(changes(requests)).toEqual([
      { method: 'DELETE', path: `/api/tasks/${A}/link`, body: undefined },
    ])
  })

  it("shows the API's reason when a link is refused, and stays unlinked", async () => {
    serve({ link: { taskId: A, linkedTask: null, red: false } }, ALREADY)
    renderSection()
    await screen.findByText('Not linked to a task of another project.')
    fireEvent.change(screen.getByRole('combobox', { name: 'Project' }), {
      target: { value: BOREALIS },
    })
    const target = screen.getByRole('combobox', { name: 'Task to link to' })
    await within(target).findByRole('option', { name: 'B1' })
    fireEvent.change(target, { target: { value: B } })
    fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That task is already linked to a task',
    )
    await waitFor(() =>
      expect(screen.getByText('Not linked to a task of another project.')).toBeInTheDocument(),
    )
  })
})

describe('the task link editor for a viewer who cannot change the plan', () => {
  it('shows the link and offers neither linking nor removing it', async () => {
    serve({ link: { taskId: A, linkedTask: B_TASK, red: true } })
    render(
      <MemoryRouter>
        <LinkSection task={{ id: A, projectId: APOLLO }} canEdit={false} />
      </MemoryRouter>,
    )
    await screen.findByRole('link', { name: 'B1' })
    expect(section()).toHaveClass('task-link--red')
    expect(screen.queryByRole('button', { name: 'Remove link' })).toBeNull()
  })
})
