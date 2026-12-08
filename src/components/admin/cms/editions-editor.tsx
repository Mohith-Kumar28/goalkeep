import { useRouter } from "@tanstack/react-router"
import { Dialog } from "radix-ui"
import { Check, Copy, ExternalLink, Newspaper, Pencil, Plus, Trash2, X } from "lucide-react"
import { Fragment, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import {
  adminDeleteEdition,
  adminReorderEditions,
  adminSaveEdition,
} from "@/server/cms/admin-api"
import { EDITION_BUTTON_PRESETS } from "@/server/cms/types"
import type { CmsNewsletterEdition, EditionImageSide } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { ImageField } from "./image-field"
import { InlineRichField } from "./inline-rich-field"
import {
  CmsToggle,
  FieldError,
  FormError,
  ReorderButtons,
  StatusNotice,
  arrayMove,
  slugifyText,
} from "./ui"

type EditionDraft = {
  id?: number
  editionKey: string
  month: string
  headline: string
  lead: string
  excerpt: string
  coverUrl: string
  coverAlt: string
  coverWidth: number
  coverHeight: number
  buttonBg: string
  buttonFg: string
  imageSide: EditionImageSide
  archiveNonprofitUrl: string
  archiveFunderUrl: string
  published: boolean
  sortOrder: number
}

const emptyDraft = (sortOrder: number): EditionDraft => ({
  editionKey: "",
  month: "",
  headline: "",
  lead: "",
  excerpt: "",
  coverUrl: "",
  coverAlt: "",
  coverWidth: 1600,
  coverHeight: 1073,
  buttonBg: EDITION_BUTTON_PRESETS[0].bg,
  buttonFg: EDITION_BUTTON_PRESETS[0].fg,
  imageSide: sortOrder % 2 === 0 ? "left" : "right",
  archiveNonprofitUrl: "",
  archiveFunderUrl: "",
  published: true,
  sortOrder,
})

function renderInlineEmphasis(input: string): ReactNode {
  const parts = input.split(/(<em>[\s\S]*?<\/em>|<strong>[\s\S]*?<\/strong>)/gi)
  return parts.map((part, idx) => {
    const emMatch = /^<em>([\s\S]*)<\/em>$/i.exec(part)
    if (emMatch) return <em key={idx}>{emMatch[1]}</em>
    const strongMatch = /^<strong>([\s\S]*)<\/strong>$/i.exec(part)
    if (strongMatch) return <strong key={idx}>{strongMatch[1]}</strong>
    return <Fragment key={idx}>{part.replace(/<[^>]*>/g, "")}</Fragment>
  })
}

function stripTags(input: string): string {
  return input.replace(/<[^>]*>/g, "")
}

export function EditionsEditor({
  initialEditions,
}: {
  initialEditions: Array<CmsNewsletterEdition>
}) {
  const router = useRouter()
  const [editions, setEditions] = useState<Array<CmsNewsletterEdition>>(initialEditions)
  const [notice, setNotice] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [draft, setDraft] = useState<EditionDraft>(() => emptyDraft(0))
  const [keyTouched, setKeyTouched] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [deletingEdition, setDeletingEdition] = useState<CmsNewsletterEdition | null>(null)
  const [deleting, setDeleting] = useState(false)

  function openNew() {
    setDraft(emptyDraft(0))
    setKeyTouched(false)
    setErrors({})
    setEditorOpen(true)
  }

  function openEdit(edition: CmsNewsletterEdition) {
    setDraft({
      id: edition.id,
      editionKey: edition.editionKey,
      month: edition.month,
      headline: edition.headline,
      lead: edition.lead,
      excerpt: edition.excerpt,
      coverUrl: edition.coverUrl,
      coverAlt: edition.coverAlt,
      coverWidth: edition.coverWidth,
      coverHeight: edition.coverHeight,
      buttonBg: edition.buttonBg,
      buttonFg: edition.buttonFg,
      imageSide: edition.imageSide,
      archiveNonprofitUrl: edition.archiveNonprofitUrl,
      archiveFunderUrl: edition.archiveFunderUrl,
      published: edition.published,
      sortOrder: edition.sortOrder,
    })
    setKeyTouched(true)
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
      const result = await adminSaveEdition({ data: draft })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      const saved = result.item
      if (draft.id) {
        setEditions((prev) => prev.map((entry) => (entry.id === saved.id ? saved : entry)))
        setNotice(`Saved ${saved.month} edition.`)
      } else {
        const nextList = [saved, ...editions]
        setEditions(nextList)
        await adminReorderEditions({ data: { ids: nextList.map((e) => e.id) } }).catch(() => undefined)
        setNotice(`Added ${saved.month} edition.`)
      }
      setEditorOpen(false)
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save newsletter edition. Try again." })
    } finally {
      setSaving(false)
    }
  }

  async function moveEdition(from: number, to: number) {
    if (reordering) return
    const prev = editions
    const next = arrayMove(editions, from, to).map((item, idx) => ({ ...item, sortOrder: idx }))
    setEditions(next)
    setReordering(true)
    setPageError(null)
    try {
      await adminReorderEditions({ data: { ids: next.map((e) => e.id) } })
      setNotice("Updated edition order.")
      await router.invalidate()
    } catch {
      setEditions(prev)
      setPageError("Could not reorder editions.")
    } finally {
      setReordering(false)
    }
  }

  async function confirmDelete() {
    if (!deletingEdition) return
    setDeleting(true)
    setPageError(null)
    try {
      await adminDeleteEdition({ data: { id: deletingEdition.id } })
      setEditions((prev) => prev.filter((e) => e.id !== deletingEdition.id))
      setNotice(`Deleted ${deletingEdition.month} edition.`)
      setDeletingEdition(null)
      await router.invalidate()
    } catch {
      setPageError("Could not delete newsletter edition.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Newsletter editions</h1>
          <p>
            Publish new issues of <em>The Keep-Up</em> with cover art, teaser excerpts, and Mailchimp archive links.
          </p>
        </div>
        <div className="ad-actions">
          <a href="/resources/newsletter" target="_blank" rel="noreferrer" className="dc-btn ad-btn-quiet">
            <ExternalLink aria-hidden />
            View newsletter page
          </a>
          <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
            <Plus aria-hidden />
            Add latest edition
          </button>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError message={pageError ?? undefined} />

      <section className="ad-card" aria-label="Newsletter editions list">
        {editions.length === 0 ? (
          <div className="ad-empty">
            <Newspaper aria-hidden style={{ width: 28, height: 28, color: "var(--gk-blue-deep)" }} />
            <h2>No editions yet</h2>
            <p>Add your first issue of The Keep-Up to feature it on the Newsletter page.</p>
            <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
              <Plus aria-hidden />
              Add latest edition
            </button>
          </div>
        ) : (
          <ul className="ad-cms-list">
            {editions.map((edition, index) => (
              <li key={edition.id} className="ad-cms-row">
                <ReorderButtons
                  index={index}
                  total={editions.length}
                  disabled={reordering}
                  label={edition.month}
                  onMoveUp={() => moveEdition(index, index - 1)}
                  onMoveDown={() => moveEdition(index, index + 1)}
                />
                <div className="ad-landscape-thumb">
                  <img src={edition.coverUrl} alt="" loading="lazy" />
                </div>
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <strong>{edition.month}</strong>
                    <span className="ad-chip">{edition.editionKey}</span>
                    <span className="ad-chip" data-tone={edition.published ? "teal" : "gold"}>
                      {edition.published ? "Published" : "Draft"}
                    </span>
                  </div>
                  <div className="ad-cms-row-meta">{stripTags(edition.headline)}</div>
                  <p className="ad-cms-row-excerpt">{edition.lead}</p>
                </div>
                <div className="ad-cms-row-actions">
                  <button
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => openEdit(edition)}
                  >
                    <Pencil aria-hidden />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    onClick={() => setDeletingEdition(edition)}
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
          <Dialog.Content className="ad ad-modal ad-modal-lg">
            <div className="ad-modal-head">
              <div>
                <Dialog.Title>{draft.id ? `Edit ${draft.month} edition` : "Add newsletter edition"}</Dialog.Title>
                <Dialog.Description>
                  Fill out the teaser copy and Mailchimp links for both nonprofit and funder readers.
                </Dialog.Description>
              </div>
              <Dialog.Close className="ad-icon-btn" aria-label="Close">
                <X aria-hidden />
              </Dialog.Close>
            </div>

            <form onSubmit={saveDraft} noValidate className="ad-modal-body">
              <FormError message={errors._form} />

              <div className="ad-edition-editor-grid">
                <div className="ad-form-stack">
                  <div className="ad-grid-2">
                    <div className="ad-field">
                      <label className="ad-label" htmlFor="ed-month">
                        Edition month
                      </label>
                      <input
                        id="ed-month"
                        type="text"
                        className="ad-input"
                        value={draft.month}
                        maxLength={60}
                        placeholder="November 2026"
                        aria-invalid={Boolean(errors.month)}
                        onChange={(e) => {
                          const month = e.target.value
                          setDraft((prev) => ({
                            ...prev,
                            month,
                            editionKey: keyTouched ? prev.editionKey : slugifyText(month),
                          }))
                        }}
                      />
                      <FieldError message={errors.month} />
                    </div>

                    <div className="ad-field">
                      <label className="ad-label" htmlFor="ed-key">
                        Edition key
                      </label>
                      <input
                        id="ed-key"
                        type="text"
                        className="ad-input"
                        value={draft.editionKey}
                        maxLength={60}
                        placeholder="2026-11"
                        aria-invalid={Boolean(errors.editionKey)}
                        onChange={(e) => {
                          setKeyTouched(true)
                          setDraft((prev) => ({ ...prev, editionKey: e.target.value }))
                        }}
                      />
                      <span className="ad-hint">Short unique slug (e.g. 2026-11) saved on subscriber records.</span>
                      <FieldError message={errors.editionKey} />
                    </div>
                  </div>

                  <InlineRichField
                    label="Headline"
                    value={draft.headline}
                    onChange={(headline) => setDraft((prev) => ({ ...prev, headline }))}
                    error={errors.headline}
                    required
                    maxLength={300}
                    placeholder="Why good dashboards still go <em>unused</em>"
                  />

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="ed-lead">
                      Visible lead paragraph
                    </label>
                    <textarea
                      id="ed-lead"
                      className="ad-textarea ad-textarea-sm"
                      rows={3}
                      value={draft.lead}
                      maxLength={2000}
                      aria-invalid={Boolean(errors.lead)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, lead: e.target.value }))}
                    />
                    <FieldError message={errors.lead} />
                  </div>

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="ed-excerpt">
                      Faded paywall teaser paragraph
                    </label>
                    <textarea
                      id="ed-excerpt"
                      className="ad-textarea ad-textarea-sm"
                      rows={3}
                      value={draft.excerpt}
                      maxLength={3000}
                      aria-invalid={Boolean(errors.excerpt)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, excerpt: e.target.value }))}
                    />
                    <span className="ad-hint">Readers see the opening lines fading out above the subscribe button.</span>
                    <FieldError message={errors.excerpt} />
                  </div>

                  <ImageField
                    label="Cover image"
                    value={draft.coverUrl}
                    onChange={(coverUrl) => setDraft((prev) => ({ ...prev, coverUrl }))}
                    error={errors.coverUrl}
                    required
                    aspect="landscape"
                  />

                  <div className="ad-grid-2">
                    <div className="ad-field">
                      <label className="ad-label" htmlFor="ed-cover-alt">
                        Cover image alt text
                      </label>
                      <input
                        id="ed-cover-alt"
                        type="text"
                        className="ad-input"
                        value={draft.coverAlt}
                        maxLength={400}
                        placeholder="Describe what the cover illustration shows"
                        aria-invalid={Boolean(errors.coverAlt)}
                        onChange={(e) => setDraft((prev) => ({ ...prev, coverAlt: e.target.value }))}
                      />
                      <FieldError message={errors.coverAlt} />
                    </div>

                    <div className="ad-field">
                      <span className="ad-label">Cover image side</span>
                      <div className="ad-pill-row">
                        {(["left", "right"] as const).map((side) => (
                          <button
                            key={side}
                            type="button"
                            className="ad-pill-btn"
                            data-active={draft.imageSide === side ? "true" : undefined}
                            onClick={() => setDraft((prev) => ({ ...prev, imageSide: side }))}
                          >
                            {side === "left" ? "Image on left" : "Image on right"}
                          </button>
                        ))}
                      </div>
                      <FieldError message={errors.imageSide} />
                    </div>
                  </div>

                  <div className="ad-field">
                    <span className="ad-label">CTA button colour</span>
                    <div className="ad-swatch-row">
                      {EDITION_BUTTON_PRESETS.map((preset) => {
                        const selected =
                          draft.buttonBg.toLowerCase() === preset.bg.toLowerCase() &&
                          draft.buttonFg.toLowerCase() === preset.fg.toLowerCase()
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            className="ad-swatch"
                            data-active={selected ? "true" : undefined}
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, buttonBg: preset.bg, buttonFg: preset.fg }))
                            }
                          >
                            <span
                              className="ad-swatch-dot"
                              style={{ backgroundColor: preset.bg, color: preset.fg }}
                              aria-hidden
                            >
                              Aa
                            </span>
                            <span>{preset.label}</span>
                          </button>
                        )
                      })}
                    </div>
                    <FieldError message={errors.buttonBg || errors.buttonFg} />
                  </div>

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="ed-np-url">
                      Nonprofit Mailchimp archive URL
                    </label>
                    <input
                      id="ed-np-url"
                      type="url"
                      className="ad-input"
                      value={draft.archiveNonprofitUrl}
                      maxLength={500}
                      placeholder="https://us1.campaign-archive.com/…"
                      aria-invalid={Boolean(errors.archiveNonprofitUrl)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, archiveNonprofitUrl: e.target.value }))}
                    />
                    <FieldError message={errors.archiveNonprofitUrl} />
                  </div>

                  <div className="ad-field">
                    <div className="ad-rich-head">
                      <label className="ad-label" htmlFor="ed-funder-url">
                        Funder Mailchimp archive URL
                      </label>
                      <button
                        type="button"
                        className="ad-rich-btn"
                        disabled={!draft.archiveNonprofitUrl}
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, archiveFunderUrl: prev.archiveNonprofitUrl }))
                        }
                      >
                        <Copy aria-hidden />
                        <span>Copy nonprofit URL to funder</span>
                      </button>
                    </div>
                    <input
                      id="ed-funder-url"
                      type="url"
                      className="ad-input"
                      value={draft.archiveFunderUrl}
                      maxLength={500}
                      placeholder="https://us1.campaign-archive.com/…"
                      aria-invalid={Boolean(errors.archiveFunderUrl)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, archiveFunderUrl: e.target.value }))}
                    />
                    <FieldError message={errors.archiveFunderUrl} />
                  </div>

                  <CmsToggle
                    id="ed-published"
                    checked={draft.published}
                    onChange={(published) => setDraft((prev) => ({ ...prev, published }))}
                    label="Published on the Newsletter page"
                    hint="Save as a draft until the Mailchimp issue is ready to share."
                  />
                </div>

                <aside className="ad-preview-edition-col" aria-label="Paywall card preview">
                  <span className="ad-label">Paywall card preview</span>
                  <div className="ad-preview-edition" data-side={draft.imageSide}>
                    <div className="ad-preview-edition-media">
                      {draft.coverUrl ? (
                        <img src={draft.coverUrl} alt={draft.coverAlt} />
                      ) : (
                        <div className="ad-preview-edition-empty">Cover preview</div>
                      )}
                    </div>
                    <div className="ad-preview-edition-body">
                      <span className="ad-preview-kicker">
                        The Keep-Up · {draft.month || "Month Year"}
                      </span>
                      <h3>
                        {draft.headline
                          ? renderInlineEmphasis(draft.headline)
                          : "Your edition headline appears here"}
                      </h3>
                      <p className="ad-preview-lead">
                        {draft.lead || "Visible teaser lead paragraph explaining what this issue explores."}
                      </p>
                      <div className="ad-preview-fade">
                        <p>
                          {draft.excerpt ||
                            "This excerpt fades gently into the paywall button so readers subscribe to read the full issue."}
                        </p>
                      </div>
                      <span
                        className="ad-preview-cta"
                        style={{ backgroundColor: draft.buttonBg, color: draft.buttonFg }}
                      >
                        Read the full edition
                      </span>
                    </div>
                  </div>
                </aside>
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
                  {saving ? "Saving…" : draft.id ? "Save changes" : "Publish edition"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDelete
        open={Boolean(deletingEdition)}
        onOpenChange={(open) => !deleting && !open && setDeletingEdition(null)}
        noun="edition"
        name={deletingEdition?.month ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
