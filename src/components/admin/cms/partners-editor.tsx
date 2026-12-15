import { useRouter } from "@tanstack/react-router"
import { Dialog } from "radix-ui"
import { Building2, Check, Info, Pencil, Plus, Search, Trash2, X } from "lucide-react"
import { useMemo, useState } from "react"
import type { FormEvent } from "react"
import {
  adminDeletePartner,
  adminReorderPartners,
  adminSavePartner,
} from "@/server/cms/admin-api"
import type { CmsPartner, PartnerKind } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { ImageField } from "./image-field"
import {
  CmsToggle,
  FieldError,
  FormError,
  DragHandle,
  StatusNotice,
  arrayMove,
  useDragReorder,
} from "./ui"

type FilterKind = "all" | PartnerKind

type PartnerDraft = {
  id?: number
  name: string
  kind: PartnerKind
  logoUrl: string
  visible: boolean
  sortOrder: number
}

const emptyDraft = (kind: PartnerKind, sortOrder: number): PartnerDraft => ({
  name: "",
  kind,
  logoUrl: "",
  visible: true,
  sortOrder,
})

const KIND_LABEL: Record<PartnerKind, string> = {
  org: "Nonprofit",
  funder: "Funder & intermediary",
}

export function PartnersEditor({ initialPartners }: { initialPartners: Array<CmsPartner> }) {
  const router = useRouter()
  const [partners, setPartners] = useState<Array<CmsPartner>>(initialPartners)
  const [filter, setFilter] = useState<FilterKind>("all")
  const [query, setQuery] = useState("")
  const [notice, setNotice] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [draft, setDraft] = useState<PartnerDraft>(() => emptyDraft("org", initialPartners.length))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [deletingPartner, setDeletingPartner] = useState<CmsPartner | null>(null)
  const [deleting, setDeleting] = useState(false)

  const counts = useMemo(
    () => ({
      all: partners.length,
      org: partners.filter((p) => p.kind === "org").length,
      funder: partners.filter((p) => p.kind === "funder").length,
    }),
    [partners],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return partners.filter((p) => {
      if (filter !== "all" && p.kind !== filter) return false
      if (q && !p.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [partners, filter, query])

  function openNew() {
    setDraft(emptyDraft(filter === "funder" ? "funder" : "org", partners.length))
    setErrors({})
    setEditorOpen(true)
  }

  function openEdit(partner: CmsPartner) {
    setDraft({
      id: partner.id,
      name: partner.name,
      kind: partner.kind,
      logoUrl: partner.logoUrl,
      visible: partner.visible,
      sortOrder: partner.sortOrder,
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
      const result = await adminSavePartner({ data: draft })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      const saved = result.item
      setPartners((prev) =>
        draft.id ? prev.map((entry) => (entry.id === saved.id ? saved : entry)) : [...prev, saved],
      )
      setEditorOpen(false)
      setNotice(draft.id ? `Saved “${saved.name}”.` : `Added “${saved.name}”.`)
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save partner. Try again." })
    } finally {
      setSaving(false)
    }
  }

  const drag = useDragReorder((from, to) => void moveVisibleItem(from, to), query.trim().length > 0)

  async function moveVisibleItem(filteredIndex: number, targetFilteredIndex: number) {
    if (reordering || query.trim()) return
    if (targetFilteredIndex < 0 || targetFilteredIndex >= filtered.length) return
    if (filteredIndex === targetFilteredIndex) return

    const prev = partners
    let next: Array<CmsPartner>
    if (filter === "all") {
      const fromFull = partners.findIndex((p) => p.id === filtered[filteredIndex].id)
      const toFull = partners.findIndex((p) => p.id === filtered[targetFilteredIndex].id)
      if (fromFull === -1 || toFull === -1) return
      next = arrayMove(partners, fromFull, toFull).map((item, idx) => ({ ...item, sortOrder: idx }))
    } else {
      const reordered = arrayMove(filtered, filteredIndex, targetFilteredIndex)
      let cursor = 0
      next = partners
        .map((item) => (item.kind === filter ? reordered[cursor++] : item))
        .map((item, idx) => ({ ...item, sortOrder: idx }))
    }

    setPartners(next)
    setReordering(true)
    setPageError(null)
    try {
      await adminReorderPartners({ data: { ids: next.map((p) => p.id) } })
      setNotice("Updated partner logo order.")
      await router.invalidate()
    } catch {
      setPartners(prev)
      setPageError("Could not reorder partner logos.")
    } finally {
      setReordering(false)
    }
  }

  async function confirmDelete() {
    if (!deletingPartner) return
    setDeleting(true)
    setPageError(null)
    try {
      await adminDeletePartner({ data: { id: deletingPartner.id } })
      setPartners((prev) => prev.filter((p) => p.id !== deletingPartner.id))
      setNotice(`Deleted “${deletingPartner.name}”.`)
      setDeletingPartner(null)
      await router.invalidate()
    } catch {
      setPageError("Could not delete partner.")
    } finally {
      setDeleting(false)
    }
  }

  const searching = query.trim().length > 0

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Partner logos</h1>
          <p>
            Manage nonprofit, funder, and intermediary marks shown on the homepage marquee and About page.
          </p>
        </div>
        <div className="ad-actions">
          <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
            <Plus aria-hidden />
            Add partner
          </button>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError message={pageError ?? undefined} />

      <div className="ad-toolbar">
        <div className="ad-tabs" role="tablist" aria-label="Filter partners by category">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "org", label: `Nonprofits (${counts.org})` },
              { id: "funder", label: `Funders & intermediaries (${counts.funder})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className="ad-tab"
              data-active={filter === tab.id ? "true" : undefined}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ad-search">
          <Search aria-hidden />
          <input
            type="search"
            className="ad-input"
            value={query}
            placeholder="Filter partners by name…"
            aria-label="Filter partners by name"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <section className="ad-card" aria-label="Partner logos list">
        {filter === "all" && (
          <p className="ad-inline-hint">
            <Info aria-hidden />
            <span>Filter by Nonprofits or Funders &amp; intermediaries to set display order within a section.</span>
          </p>
        )}
        {filtered.length === 0 ? (
          <div className="ad-empty">
            <Building2 aria-hidden style={{ width: 28, height: 28, color: "var(--gk-blue-deep)" }} />
            <h2>{searching ? `No partners match “${query}”` : "No partners in this group"}</h2>
            <p>
              {searching
                ? "Try a shorter search term or switch to All."
                : "Add a partner organisation with a transparent PNG or SVG logo."}
            </p>
            {searching ? (
              <button type="button" className="dc-btn ad-btn-quiet" onClick={() => setQuery("")}>
                Clear search
              </button>
            ) : (
              <button type="button" className="dc-btn dc-btn-primary" onClick={openNew}>
                <Plus aria-hidden />
                Add partner
              </button>
            )}
          </div>
        ) : (
          <ul className="ad-cms-list">
            {filtered.map((partner, index) => (
              <li key={partner.id} className="ad-cms-row" {...drag.rowProps(index)}>
                <DragHandle {...drag.handleProps(index, filtered.length, partner.name)} />
                <div className="ad-partner-thumb">
                  <img src={partner.logoUrl} alt="" loading="lazy" />
                </div>
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <strong>{partner.name}</strong>
                    <span className="ad-chip" data-tone={partner.kind === "funder" ? "funder" : "nonprofit"}>
                      {KIND_LABEL[partner.kind]}
                    </span>
                    {!partner.visible && <span className="ad-chip">Hidden</span>}
                  </div>
                  <div className="ad-cms-row-meta muted">{partner.logoUrl}</div>
                </div>
                <div className="ad-cms-row-actions">
                  <button
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => openEdit(partner)}
                  >
                    <Pencil aria-hidden />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    onClick={() => setDeletingPartner(partner)}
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
          <Dialog.Content className="ad ad-modal ad-modal-sm">
            <div className="ad-modal-head">
              <div>
                <Dialog.Title>{draft.id ? "Edit partner logo" : "Add partner logo"}</Dialog.Title>
                <Dialog.Description>
                  Upload a crisp PNG or SVG with a transparent background for best results.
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
                  <label className="ad-label" htmlFor="partner-name">
                    Organisation name
                  </label>
                  <input
                    id="partner-name"
                    type="text"
                    className="ad-input"
                    value={draft.name}
                    maxLength={160}
                    placeholder="e.g. Apni Shala Foundation"
                    aria-invalid={Boolean(errors.name)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  />
                  <FieldError message={errors.name} />
                </div>

                <div className="ad-field">
                  <label className="ad-label" htmlFor="partner-kind">
                    Category
                  </label>
                  <select
                    id="partner-kind"
                    className="ad-select"
                    value={draft.kind}
                    aria-invalid={Boolean(errors.kind)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, kind: e.target.value as PartnerKind }))}
                  >
                    <option value="org">Nonprofit</option>
                    <option value="funder">Funder &amp; intermediary</option>
                  </select>
                  <FieldError message={errors.kind} />
                </div>

                <ImageField
                  label="Logo image"
                  value={draft.logoUrl}
                  onChange={(logoUrl) => setDraft((prev) => ({ ...prev, logoUrl }))}
                  error={errors.logoUrl}
                  required
                  aspect="logo"
                  preserveTransparency
                  hint="PNG transparency and SVG logos are preserved automatically."
                />

                <CmsToggle
                  id="partner-visible"
                  checked={draft.visible}
                  onChange={(visible) => setDraft((prev) => ({ ...prev, visible }))}
                  label="Visible on the website"
                  hint="Hide a logo temporarily without deleting it."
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
                  {saving ? "Saving…" : draft.id ? "Save changes" : "Add partner"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDelete
        open={Boolean(deletingPartner)}
        onOpenChange={(open) => !deleting && !open && setDeletingPartner(null)}
        noun="partner"
        name={deletingPartner?.name ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
