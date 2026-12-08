import { useRouter } from "@tanstack/react-router"
import { Dialog } from "radix-ui"
import { Check, Pencil, Plus, Trash2, Users, X } from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import type { Tone } from "@/components/design/tones"
import {
  adminDeleteTeamMember,
  adminReorderTeam,
  adminSaveTeamMember,
} from "@/server/cms/admin-api"
import type { CmsTeamMember } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { ImageField } from "./image-field"
import {
  CmsToggle,
  FOCAL_PRESETS,
  FieldError,
  FormError,
  ReorderButtons,
  StatusNotice,
  TONE_OPTIONS,
  arrayMove,
} from "./ui"

type TeamDraft = {
  id?: number
  name: string
  role: string
  bio: string
  photoUrl: string
  photoPosition: string
  tone: Tone
  visible: boolean
  sortOrder: number
}

const emptyDraft = (sortOrder: number): TeamDraft => ({
  name: "",
  role: "",
  bio: "",
  photoUrl: "",
  photoPosition: "50% 30%",
  tone: "gold",
  visible: true,
  sortOrder,
})

export function TeamEditor({ initialTeam }: { initialTeam: Array<CmsTeamMember> }) {
  const router = useRouter()
  const [members, setMembers] = useState<Array<CmsTeamMember>>(initialTeam)
  const [notice, setNotice] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [draft, setDraft] = useState<TeamDraft>(() => emptyDraft(initialTeam.length))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [deletingMember, setDeletingMember] = useState<CmsTeamMember | null>(null)
  const [deleting, setDeleting] = useState(false)

  function openNew() {
    setDraft(emptyDraft(members.length))
    setErrors({})
    setEditorOpen(true)
  }

  function openEdit(member: CmsTeamMember) {
    setDraft({
      id: member.id,
      name: member.name,
      role: member.role,
      bio: member.bio,
      photoUrl: member.photoUrl,
      photoPosition: member.photoPosition,
      tone: member.tone,
      visible: member.visible,
      sortOrder: member.sortOrder,
    })
    setErrors({})
    setEditorOpen(true)
  }

  async function saveDraft(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setErrors({})
    setPageError(null)
    try {
      const result = await adminSaveTeamMember({ data: draft })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      const saved = result.item
      setMembers((prev) =>
        draft.id ? prev.map((entry) => (entry.id === saved.id ? saved : entry)) : [...prev, saved],
      )
      setEditorOpen(false)
      setNotice(draft.id ? `Saved ${saved.name}.` : `Added ${saved.name}.`)
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save team member. Try again." })
    } finally {
      setSaving(false)
    }
  }

  async function moveMember(from: number, to: number) {
    if (reordering) return
    const prev = members
    const next = arrayMove(members, from, to).map((item, idx) => ({ ...item, sortOrder: idx }))
    setMembers(next)
    setReordering(true)
    setPageError(null)
    try {
      await adminReorderTeam({ data: { ids: next.map((m) => m.id) } })
      setNotice("Updated team order.")
      await router.invalidate()
    } catch {
      setMembers(prev)
      setPageError("Could not reorder team members.")
    } finally {
      setReordering(false)
    }
  }

  async function confirmDelete() {
    if (!deletingMember) return
    setDeleting(true)
    setPageError(null)
    try {
      await adminDeleteTeamMember({ data: { id: deletingMember.id } })
      setMembers((prev) => prev.filter((m) => m.id !== deletingMember.id))
      setNotice(`Deleted ${deletingMember.name}.`)
      setDeletingMember(null)
      await router.invalidate()
    } catch {
      setPageError("Could not delete team member.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Team members</h1>
          <p>Manage Goalkeep team profiles, roles, bios, and portrait framing on the About page.</p>
        </div>
        <div className="ad-actions">
          <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
            <Plus aria-hidden />
            Add team member
          </button>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError message={pageError ?? undefined} />

      <section className="ad-card" aria-label="Team members list">
        {members.length === 0 ? (
          <div className="ad-empty">
            <Users aria-hidden style={{ width: 28, height: 28, color: "var(--gk-blue-deep)" }} />
            <h2>No team members yet</h2>
            <p>Add team members to display their portraits and bios on the About page.</p>
            <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
              <Plus aria-hidden />
              Add team member
            </button>
          </div>
        ) : (
          <ul className="ad-cms-list">
            {members.map((member, index) => (
              <li key={member.id} className="ad-cms-row">
                <ReorderButtons
                  index={index}
                  total={members.length}
                  disabled={reordering}
                  label={member.name}
                  onMoveUp={() => moveMember(index, index - 1)}
                  onMoveDown={() => moveMember(index, index + 1)}
                />
                <div className="ad-portrait-thumb">
                  <img
                    src={member.photoUrl}
                    alt=""
                    style={{ objectPosition: member.photoPosition }}
                    loading="lazy"
                  />
                </div>
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <strong>{member.name}</strong>
                    <span className="ad-chip" data-tone={member.tone}>
                      {member.tone}
                    </span>
                    {!member.visible && <span className="ad-chip">Hidden</span>}
                  </div>
                  <div className="ad-cms-row-meta">{member.role}</div>
                  <p className="ad-cms-row-excerpt">{member.bio}</p>
                </div>
                <div className="ad-cms-row-actions">
                  <button
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => openEdit(member)}
                  >
                    <Pencil aria-hidden />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    onClick={() => setDeletingMember(member)}
                  >
                    <Trash2 aria-hidden />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog.Root open={editorOpen} onOpenChange={(open) => !saving && setEditorOpen(open)}>
        <Dialog.Portal>
          <Dialog.Overlay className="ad-overlay" />
          <Dialog.Content className="ad ad-modal">
            <div className="ad-modal-head">
              <div>
                <Dialog.Title>{draft.id ? "Edit team member" : "Add team member"}</Dialog.Title>
                <Dialog.Description>
                  Adjust the portrait focal point so faces stay centered in the frame.
                </Dialog.Description>
              </div>
              <Dialog.Close className="ad-icon-btn" aria-label="Close">
                <X aria-hidden />
              </Dialog.Close>
            </div>

            <form onSubmit={saveDraft} noValidate className="ad-modal-body">
              <FormError message={errors._form} />

              <div className="ad-form-stack">
                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="team-name">
                      Full name
                    </label>
                    <input
                      id="team-name"
                      type="text"
                      className="ad-input"
                      value={draft.name}
                      maxLength={120}
                      placeholder="e.g. Manije Kelkar"
                      aria-invalid={Boolean(errors.name)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                    />
                    <FieldError message={errors.name} />
                  </div>

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="team-role">
                      Role / title
                    </label>
                    <input
                      id="team-role"
                      type="text"
                      className="ad-input"
                      value={draft.role}
                      maxLength={160}
                      placeholder="e.g. Founder & Director"
                      aria-invalid={Boolean(errors.role)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, role: e.target.value }))}
                    />
                    <FieldError message={errors.role} />
                  </div>
                </div>

                <div className="ad-field">
                  <label className="ad-label" htmlFor="team-bio">
                    Bio
                  </label>
                  <textarea
                    id="team-bio"
                    className="ad-textarea ad-textarea-sm"
                    rows={4}
                    value={draft.bio}
                    maxLength={2000}
                    aria-invalid={Boolean(errors.bio)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bio: e.target.value }))}
                  />
                  <FieldError message={errors.bio} />
                </div>

                <ImageField
                  label="Portrait photo"
                  value={draft.photoUrl}
                  onChange={(photoUrl) => setDraft((prev) => ({ ...prev, photoUrl }))}
                  error={errors.photoUrl}
                  required
                  aspect="portrait"
                  objectPosition={draft.photoPosition}
                />

                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="team-position">
                      Portrait focal point
                    </label>
                    <div className="ad-pill-row">
                      {FOCAL_PRESETS.map((preset) => (
                        <button
                          key={preset.value}
                          type="button"
                          className="ad-pill-btn"
                          data-active={draft.photoPosition === preset.value ? "true" : undefined}
                          onClick={() => setDraft((prev) => ({ ...prev, photoPosition: preset.value }))}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <input
                      id="team-position"
                      type="text"
                      className="ad-input"
                      value={draft.photoPosition}
                      maxLength={40}
                      placeholder="50% 30%"
                      aria-invalid={Boolean(errors.photoPosition)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, photoPosition: e.target.value }))}
                    />
                    <FieldError message={errors.photoPosition} />
                  </div>

                  <div className="ad-field">
                    <span className="ad-label">Card accent colour</span>
                    <div className="ad-pill-row">
                      {TONE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="ad-pill-btn ad-tone-pill"
                          data-tone={opt.value}
                          data-active={draft.tone === opt.value ? "true" : undefined}
                          onClick={() => setDraft((prev) => ({ ...prev, tone: opt.value }))}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <FieldError message={errors.tone} />
                  </div>
                </div>

                <CmsToggle
                  id="team-visible"
                  checked={draft.visible}
                  onChange={(visible) => setDraft((prev) => ({ ...prev, visible }))}
                  label="Visible on the About page"
                  hint="Uncheck to hide a profile without removing it."
                />
              </div>

              <div className="ad-dialog-actions">
                <button
                  type="button"
                  className="dc-btn ad-btn-quiet"
                  onClick={() => setEditorOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="dc-btn dc-btn-primary" disabled={saving}>
                  <Check aria-hidden />
                  {saving ? "Saving…" : draft.id ? "Save changes" : "Add team member"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDelete
        open={Boolean(deletingMember)}
        onOpenChange={(open) => !deleting && !open && setDeletingMember(null)}
        noun="team member"
        name={deletingMember?.name ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
