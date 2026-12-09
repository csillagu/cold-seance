import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '../api.ts'
import { formatDay } from '../gantt/gantt-model.ts'
import { useSignInRedirect } from '../sign-in-redirect.ts'
import { type ApiTaskLink, linkNote } from './task-link.ts'
import './task-relations.css'

/** A task of another project as the link editor offers it. */
interface Choice {
  id: string
  title: string
  milestone: unknown
}

interface Project {
  id: string
  name: string
}

type State =
  | { state: 'loading' }
  | { state: 'loaded'; link: ApiTaskLink; projects: Project[] }
  | { state: 'failed' }

function refusalOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'The change could not be saved. Try again.'
}

const dayOrNone = (day: string | null) => (day === null ? 'none' : formatDay(day, true))

/**
 * The task link editor (SC-135): the task of another project this task is linked to, if any, with
 * that task's project and planned dates, shown in red with a note while their dates differ
 * (SC-136, FR-218). It links the task to a task of another project the viewer can read, picked by
 * project and then by task, and removes the link (FR-217), to a viewer whose role may change the
 * plan. Each change is saved through the REST
 * API, which decides what is allowed (FR-219); a refusal is shown with the API's reason. A link
 * moves nothing, so the rest of the page is not read again.
 */
export function LinkSection({
  task,
  canEdit = true,
}: {
  task: { id: string; projectId: string }
  /** Whether the viewer's role may change the plan; the API still decides each change. */
  canEdit?: boolean
}) {
  const toSignIn = useSignInRedirect()
  const [loaded, setLoaded] = useState<State>({ state: 'loading' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const path = `/tasks/${encodeURIComponent(task.id)}/link`

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const [link, projects] = await Promise.all([
        api<ApiTaskLink>(path, { signal }),
        api<Project[]>('/projects', { signal }),
      ])
      setLoaded({ state: 'loaded', link, projects })
    },
    [path],
  )

  useEffect(() => {
    const abort = new AbortController()
    load(abort.signal).catch((failure: unknown) => {
      if (!abort.signal.aborted && !toSignIn(failure)) setLoaded({ state: 'failed' })
    })
    return () => abort.abort()
  }, [load, toSignIn])

  const change = async (method: 'PUT' | 'DELETE', body?: unknown) => {
    setSaving(true)
    setError(null)
    try {
      const link = await api<ApiTaskLink>(path, { method, body })
      setLoaded((current) => (current.state === 'loaded' ? { ...current, link } : current))
    } catch (refusal) {
      if (!toSignIn(refusal)) setError(refusalOf(refusal))
    } finally {
      setSaving(false)
    }
  }

  const heading = (
    <h2 id="link-heading" className="task-page__heading">
      Linked task
    </h2>
  )
  if (loaded.state !== 'loaded') {
    return (
      <section className="task-page__card" aria-labelledby="link-heading">
        {heading}
        <p className="task-editor__muted">
          {loaded.state === 'loading' ? 'Loading…' : 'The link could not be loaded.'}
        </p>
      </section>
    )
  }

  const { link, projects } = loaded
  const others = projects.filter((project) => project.id !== task.projectId)
  const projectName = (id: string) =>
    projects.find((project) => project.id === id)?.name ?? 'another project'
  const linked = link.linkedTask

  return (
    <section
      className={`task-page__card${link.red ? ' task-link--red' : ''}`}
      aria-labelledby="link-heading"
    >
      {heading}
      {linked ? (
        <div className="task-relations__list" role="group" aria-label="Linked task">
          <p className="task-link__task">
            <Link to={`/tasks/${encodeURIComponent(linked.id)}`}>{linked.title}</Link> in{' '}
            {projectName(linked.projectId)}, planned {dayOrNone(linked.plannedStart)} to{' '}
            {dayOrNone(linked.plannedFinish)}
          </p>
          {link.red ? (
            <p className="task-link__note">{linkNote(link, projectName(linked.projectId))}</p>
          ) : null}
          {canEdit ? (
            <div className="task-editor__row">
              <button
                type="button"
                className="task-editor__button"
                disabled={saving}
                onClick={() => void change('DELETE')}
              >
                Remove link
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <p className="task-editor__empty">Not linked to a task of another project.</p>
          {canEdit ? (
            <AddLink
              projects={others}
              saving={saving}
              onAdd={(id) => void change('PUT', { linkedTaskId: id })}
            />
          ) : null}
        </>
      )}
      {error ? (
        <p role="alert" className="task-page__error">
          {error}
        </p>
      ) : null}
    </section>
  )
}

/** Picks a project the viewer can read, other than the task's own, then a task of it. */
function AddLink({
  projects,
  saving,
  onAdd,
}: {
  projects: Project[]
  saving: boolean
  onAdd: (taskId: string) => void
}) {
  const toSignIn = useSignInRedirect()
  const [projectId, setProjectId] = useState('')
  const [choices, setChoices] = useState<Choice[] | 'failed' | null>(null)
  const [chosen, setChosen] = useState('')

  useEffect(() => {
    if (projectId === '') return undefined
    const abort = new AbortController()
    setChoices(null)
    api<Choice[]>(`/projects/${encodeURIComponent(projectId)}/tasks`, {
      signal: abort.signal,
    }).then(
      // A milestone cannot be linked (SRC-303), so none is offered.
      (found) => setChoices(found.filter((other) => !other.milestone)),
      (failure: unknown) => {
        if (!abort.signal.aborted && !toSignIn(failure)) setChoices('failed')
      },
    )
    return () => abort.abort()
  }, [projectId, toSignIn])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (chosen === '') return
    onAdd(chosen)
    setChosen('')
  }

  if (projects.length === 0) {
    return <p className="task-editor__muted">You can read no other project to link to.</p>
  }
  return (
    <>
      <form className="task-editor__row" onSubmit={submit}>
        <label className="task-editor__field">
          Project
          <select
            className="task-editor__add"
            value={projectId}
            onChange={(event) => {
              setProjectId(event.target.value)
              setChosen('')
            }}
          >
            <option value="">Choose a project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
        <label className="task-editor__field">
          Task to link to
          <select
            className="task-editor__add"
            value={chosen}
            disabled={projectId === ''}
            onChange={(event) => setChosen(event.target.value)}
          >
            <option value="">Choose a task</option>
            {(Array.isArray(choices) ? choices : []).map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="task-editor__button" disabled={saving || chosen === ''}>
          Link
        </button>
      </form>
      {choices === 'failed' ? (
        <p className="task-editor__muted">The project's tasks could not be loaded.</p>
      ) : null}
    </>
  )
}
