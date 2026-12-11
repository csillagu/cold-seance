import { useState } from 'react'
import { PROPOSAL_TITLE_MAX_LENGTH } from './proposal.ts'
import './proposal-edit.css'

interface ProposalTitleProps {
  /** The name the page gives the proposal: its title, or who created it and its projects. */
  name: string
  /** Its title; null for none. */
  title: string | null
  /** Whether it waits for review, and so can be renamed. */
  canAct: boolean
  busy: boolean
  /** Why the last rename was refused, if it was. */
  error: string | null
  /** Renames it: a title, or null to remove it. */
  onRename: (title: string | null) => void
}

/**
 * The proposal's name, as the page's heading, and the way to rename it (FR-234, SC-143): while it
 * waits for review, whoever may edit it gives it a title, changes it or removes it. The REST API
 * decides who may; a refusal is shown here. A rename is an edit, so the page says that each
 * project approves the proposal again.
 */
export function ProposalTitle({ name, title, canAct, busy, error, onRename }: ProposalTitleProps) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div className="proposal-title">
      <h1 className="page__title">{name}</h1>
      {draft === null ? (
        canAct && (
          <button
            type="button"
            className="task-editor__button task-editor__button--quiet"
            disabled={busy}
            onClick={() => setDraft(title ?? '')}
          >
            Rename
          </button>
        )
      ) : (
        <form
          className="proposal-title__form"
          aria-label="Rename the proposal"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(draft.trim() === '' ? null : draft)
            setDraft(null)
          }}
        >
          <label className="task-editor__field">
            Title
            <input
              type="text"
              value={draft}
              maxLength={PROPOSAL_TITLE_MAX_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <p className="task-editor__muted">
            Left empty, the proposal is named by who created it and its projects. Renaming is an
            edit: each project approves the proposal again.
          </p>
          <div className="proposal-edit__actions">
            <button
              type="submit"
              className="task-editor__button task-editor__button--primary"
              disabled={busy}
            >
              Save title
            </button>
            <button
              type="button"
              className="task-editor__button"
              disabled={busy}
              onClick={() => setDraft(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {error !== null && (
        <p role="alert" className="proposal-edit__error">
          {error}
        </p>
      )}
    </div>
  )
}
