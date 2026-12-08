import { useRouter } from "@tanstack/react-router"
import { Dialog } from "radix-ui"
import { ArrowRight, Check, Megaphone, Pencil, Plus, Trash2, X } from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import {
  adminDeleteBannerItem,
  adminReorderBannerItems,
  adminSaveBannerItem,
  adminSaveSiteSettings,
} from "@/server/cms/admin-api"
import type { CmsBannerItem, CmsSiteSettings } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import {
  CmsToggle,
  FieldError,
  FormError,
  ReorderButtons,
  StatusNotice,
  arrayMove,
} from "./ui"

type BannerDraft = {
  id?: number
  text: string
  linkLabel: string
  linkUrl: string
  enabled: boolean
  sortOrder: number
}

const emptyDraft = (sortOrder: number): BannerDraft => ({
  text: "",
  linkLabel: "",
  linkUrl: "",
  enabled: true,
  sortOrder,
})

export function BannerEditor({
  initialItems,
  initialSettings,
}: {
  initialItems: Array<CmsBannerItem>
  initialSettings: CmsSiteSettings
}) {
  const router = useRouter()
  const [items, setItems] = useState<Array<CmsBannerItem>>(initialItems)
  const [blogLive, setBlogLive] = useState(initialSettings.blogLive)
  const [savingSettings, setSavingSettings] = useState(false)

  const [notice, setNotice] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [draft, setDraft] = useState<BannerDraft>(() => emptyDraft(initialItems.length))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [deletingItem, setDeletingItem] = useState<CmsBannerItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const activeItems = items.filter((item) => item.enabled)

  function openNew() {
    setDraft(emptyDraft(items.length))
    setErrors({})
    setEditorOpen(true)
  }

  function openEdit(item: CmsBannerItem) {
    setDraft({
      id: item.id,
      text: item.text,
      linkLabel: item.linkLabel,
      linkUrl: item.linkUrl,
      enabled: item.enabled,
      sortOrder: item.sortOrder,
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
      const result = await adminSaveBannerItem({ data: draft })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      const saved = result.item
      setItems((prev) =>
        draft.id ? prev.map((entry) => (entry.id === saved.id ? saved : entry)) : [...prev, saved],
      )
      setEditorOpen(false)
      setNotice(draft.id ? "Saved banner item." : "Added banner item.")
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save banner item. Try again." })
    } finally {
      setSaving(false)
    }
  }

  async function quickToggleEnabled(item: CmsBannerItem) {
    setPageError(null)
    try {
      const result = await adminSaveBannerItem({
        data: {
          id: item.id,
          text: item.text,
          linkLabel: item.linkLabel,
          linkUrl: item.linkUrl,
          enabled: !item.enabled,
          sortOrder: item.sortOrder,
        },
      })
      if (!result.ok) {
        const firstError = Object.values(result.errors)[0] as string | undefined
        setPageError(result.errors._form || firstError || "Could not update item.")
        return
      }
      setItems((prev) => prev.map((entry) => (entry.id === item.id ? result.item : entry)))
      setNotice(result.item.enabled ? "Banner item enabled." : "Banner item paused.")
      await router.invalidate()
    } catch {
      setPageError("Could not update banner item.")
    }
  }

  async function moveItem(from: number, to: number) {
    if (reordering) return
    const next = arrayMove(items, from, to).map((item, idx) => ({ ...item, sortOrder: idx }))
    const prev = items
    setItems(next)
    setReordering(true)
    setPageError(null)
    try {
      await adminReorderBannerItems({ data: { ids: next.map((item) => item.id) } })
      setNotice("Updated banner order.")
      await router.invalidate()
    } catch {
      setItems(prev)
      setPageError("Could not reorder banner items.")
    } finally {
      setReordering(false)
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return
    setDeleting(true)
    setPageError(null)
    try {
      await adminDeleteBannerItem({ data: { id: deletingItem.id } })
      setItems((prev) => prev.filter((item) => item.id !== deletingItem.id))
      setDeletingItem(null)
      setNotice("Deleted banner item.")
      await router.invalidate()
    } catch {
      setPageError("Could not delete banner item.")
    } finally {
      setDeleting(false)
    }
  }

  async function toggleBlogLive(next: boolean) {
    setSavingSettings(true)
    setPageError(null)
    const prev = blogLive
    setBlogLive(next)
    try {
      const saved = await adminSaveSiteSettings({ data: { blogLive: next } })
      setBlogLive(saved.blogLive)
      setNotice(
        saved.blogLive
          ? "Blog is now visible in the site navigation and footer."
          : "Blog is now hidden from the site navigation and footer.",
      )
      await router.invalidate()
    } catch {
      setBlogLive(prev)
      setPageError("Could not update site navigation settings.")
    } finally {
      setSavingSettings(false)
    }
  }

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Announcement banner</h1>
          <p>
            Manage the navy announcement strip above the site navigation. One active item shows as a centered strip;
            two or more active items scroll as a continuous ticker.
          </p>
        </div>
        <div className="ad-actions">
          <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
            <Plus aria-hidden />
            Add announcement
          </button>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError message={pageError ?? undefined} />

      <section className="ad-card ad-cms-block" aria-labelledby="banner-preview-heading">
        <div className="ad-card-head">
          <h2 id="banner-preview-heading">Live preview</h2>
          <span className="ad-chip" data-tone={activeItems.length > 0 ? "teal" : undefined}>
            {activeItems.length === 0
              ? "Hidden (0 active)"
              : activeItems.length === 1
                ? "Single strip (1 active)"
                : `Scrolling ticker (${activeItems.length} active)`}
          </span>
        </div>
        <div className="ad-preview-banner-wrap">
          {activeItems.length === 0 ? (
            <div className="ad-preview-banner-empty">
              No active announcements. The banner will not appear on the public site.
            </div>
          ) : activeItems.length === 1 ? (
            <div className="ad-preview-banner" data-mode="single">
              <span className="ad-preview-banner-item">
                <span>{activeItems[0].text}</span>
                {activeItems[0].linkLabel && (
                  <span className="ad-preview-banner-link">
                    {activeItems[0].linkLabel}
                    <ArrowRight aria-hidden />
                  </span>
                )}
              </span>
            </div>
          ) : (
            <div className="ad-preview-banner" data-mode="ticker">
              <div className="ad-preview-ticker-track">
                {[0, 1].map((dup) => (
                  <div key={dup} className="ad-preview-ticker-group" aria-hidden={dup === 1}>
                    {activeItems.map((item) => (
                      <span key={`${dup}-${item.id}`} className="ad-preview-banner-item">
                        <span className="ad-preview-dot" aria-hidden />
                        <span>{item.text}</span>
                        {item.linkLabel && (
                          <span className="ad-preview-banner-link">
                            {item.linkLabel}
                            <ArrowRight aria-hidden />
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="ad-card ad-cms-block" aria-labelledby="banner-items-heading">
        <div className="ad-card-head">
          <h2 id="banner-items-heading">Announcements ({items.length})</h2>
        </div>

        {items.length === 0 ? (
          <div className="ad-empty">
            <Megaphone aria-hidden style={{ width: 28, height: 28, color: "var(--gk-blue-deep)" }} />
            <h2>No announcements yet</h2>
            <p>Add an announcement to highlight open applications, a new report, or an upcoming event.</p>
            <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
              <Plus aria-hidden />
              Add announcement
            </button>
          </div>
        ) : (
          <ul className="ad-cms-list">
            {items.map((item, index) => (
              <li key={item.id} className="ad-cms-row">
                <ReorderButtons
                  index={index}
                  total={items.length}
                  disabled={reordering}
                  label="announcement"
                  onMoveUp={() => moveItem(index, index - 1)}
                  onMoveDown={() => moveItem(index, index + 1)}
                />
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <strong>{item.text}</strong>
                    <span className="ad-chip" data-tone={item.enabled ? "teal" : undefined}>
                      {item.enabled ? "Active" : "Hidden"}
                    </span>
                  </div>
                  {item.linkLabel || item.linkUrl ? (
                    <div className="ad-cms-row-meta">
                      {item.linkLabel && <span>Link: “{item.linkLabel}”</span>}
                      {item.linkUrl && <span className="muted">→ {item.linkUrl}</span>}
                    </div>
                  ) : (
                    <div className="ad-cms-row-meta muted">No link attached</div>
                  )}
                </div>
                <div className="ad-cms-row-actions">
                  <button
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => quickToggleEnabled(item)}
                  >
                    {item.enabled ? "Hide" : "Enable"}
                  </button>
                  <button
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil aria-hidden />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    onClick={() => setDeletingItem(item)}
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

      <section className="ad-card" aria-labelledby="site-nav-heading">
        <div className="ad-card-head">
          <h2 id="site-nav-heading">Site navigation settings</h2>
          <span className="ad-chip" data-tone={blogLive ? "teal" : "gold"}>
            {blogLive ? "Blog live" : "Blog hidden"}
          </span>
        </div>
        <div className="ad-form-fields">
          <CmsToggle
            id="toggle-blog-live"
            checked={blogLive}
            disabled={savingSettings}
            onChange={toggleBlogLive}
            label="Show Blog in navigation & footer"
            hint="When switched off, the Blog link is hidden from the top menu and footer while you draft articles."
          />
        </div>
      </section>

      <Dialog.Root open={editorOpen} onOpenChange={(open) => !saving && setEditorOpen(open)}>
        <Dialog.Portal>
          <Dialog.Overlay className="ad-overlay" />
          <Dialog.Content className="ad ad-modal ad-modal-sm">
            <div className="ad-modal-head">
              <div>
                <Dialog.Title>{draft.id ? "Edit announcement" : "Add announcement"}</Dialog.Title>
                <Dialog.Description>
                  Keep announcements short so they scan cleanly on mobile and desktop.
                </Dialog.Description>
              </div>
              <Dialog.Close className="ad-icon-btn" aria-label="Close">
                <X aria-hidden />
              </Dialog.Close>
            </div>

            <form onSubmit={saveDraft} noValidate className="ad-modal-body">
              <FormError message={errors._form} />

              <div className="ad-form-stack">
                <div className="ad-field">
                  <label className="ad-label" htmlFor="banner-text">
                    Announcement text
                  </label>
                  <input
                    id="banner-text"
                    type="text"
                    className="ad-input"
                    value={draft.text}
                    maxLength={240}
                    placeholder="Kickstarter 3.0 applications are open for nonprofits."
                    aria-invalid={Boolean(errors.text)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, text: e.target.value }))}
                  />
                  <FieldError message={errors.text} />
                </div>

                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="banner-link-label">
                      Link label (optional)
                    </label>
                    <input
                      id="banner-link-label"
                      type="text"
                      className="ad-input"
                      value={draft.linkLabel}
                      maxLength={80}
                      placeholder="Apply now"
                      aria-invalid={Boolean(errors.linkLabel)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, linkLabel: e.target.value }))}
                    />
                    <FieldError message={errors.linkLabel} />
                  </div>

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="banner-link-url">
                      Link URL (optional)
                    </label>
                    <input
                      id="banner-link-url"
                      type="text"
                      className="ad-input"
                      value={draft.linkUrl}
                      maxLength={500}
                      placeholder="/programs/kickstarter or https://…"
                      aria-invalid={Boolean(errors.linkUrl)}
                      onChange={(e) => setDraft((prev) => ({ ...prev, linkUrl: e.target.value }))}
                    />
                    <FieldError message={errors.linkUrl} />
                  </div>
                </div>

                <CmsToggle
                  id="banner-enabled"
                  checked={draft.enabled}
                  onChange={(enabled) => setDraft((prev) => ({ ...prev, enabled }))}
                  label="Show on the website"
                  hint="Turn off to keep this announcement saved as a draft."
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
                  {saving ? "Saving…" : draft.id ? "Save changes" : "Add announcement"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDelete
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !deleting && !open && setDeletingItem(null)}
        noun="announcement"
        name={deletingItem?.text ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
