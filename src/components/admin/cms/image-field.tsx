import { Dialog } from "radix-ui"
import { FolderOpen, Image as ImageIcon, Loader2, Search, Trash2, Upload, X } from "lucide-react"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import type { ChangeEvent } from "react"
import { adminDeleteMedia, adminListMedia } from "@/server/cms/admin-api"
import type { CmsMediaCategory, CmsMediaItem } from "@/server/cms/types"
import "@/styles/admin-cms-extra.css"
import { ConfirmDelete } from "../confirm-delete"
import { FieldError, StatusNotice, formatBytes } from "./ui"

const COMPRESS_THRESHOLD_BYTES = 450 * 1024
const TARGET_MAX_BYTES = 640 * 1024

type MediaFilter = "all" | "upload" | CmsMediaCategory

const MEDIA_FILTERS: ReadonlyArray<{ id: MediaFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "upload", label: "Uploaded" },
  { id: "case-studies", label: "Case studies" },
  { id: "team", label: "Team" },
  { id: "partners", label: "Partners" },
  { id: "editorial", label: "Editorial" },
  { id: "site", label: "Site photos" },
]

const CATEGORY_LABELS: Record<CmsMediaCategory, string> = {
  "case-studies": "Case studies",
  team: "Team",
  partners: "Partners",
  editorial: "Editorial",
  site: "Site photos",
}

export type ImageFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  hint?: string
  aspect?: "logo" | "portrait" | "landscape"
  objectPosition?: string
  preserveTransparency?: boolean
}

export type MediaLibraryDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedUrl?: string
  onSelect: (item: CmsMediaItem) => void
  onDeleted?: (item: CmsMediaItem) => void
}

async function compressImage(
  file: File,
  maxWidth: number,
  quality: number,
): Promise<{ blob: Blob; filename: string } | null> {
  const imageUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("Could not read image."))
      el.src = imageUrl
    })

    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((out) => resolve(out), "image/webp", quality)
    })
    if (!blob) return null

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image"
    return { blob, filename: `${baseName}.webp` }
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}

async function prepareUpload(file: File, preserveTransparency: boolean): Promise<{ file: Blob; filename: string }> {
  const isSvg = file.type === "image/svg+xml"
  const keepPng = preserveTransparency && file.type === "image/png"
  if (file.size <= COMPRESS_THRESHOLD_BYTES || isSvg || keepPng) {
    return { file, filename: file.name || "image" }
  }

  const first = await compressImage(file, 1600, 0.84)
  if (!first) return { file, filename: file.name || "image" }
  if (first.blob.size <= TARGET_MAX_BYTES) {
    return { file: first.blob, filename: first.filename }
  }

  const second = await compressImage(file, 1280, 0.72)
  if (second && second.blob.size < first.blob.size) {
    return { file: second.blob, filename: second.filename }
  }
  return { file: first.blob, filename: first.filename }
}

export async function uploadImageFile(
  file: File,
  preserveTransparency = false,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  try {
    const prepared = await prepareUpload(file, preserveTransparency)
    const form = new FormData()
    form.append("file", prepared.file, prepared.filename)

    const response = await fetch("/api/admin/media", {
      method: "POST",
      body: form,
    })
    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean
      url?: string
      error?: string
      errors?: Record<string, string>
    } | null

    if (!response.ok || !payload?.ok || !payload.url) {
      const message =
        payload?.error ??
        (payload?.errors ? Object.values(payload.errors)[0] : null) ??
        "Could not upload image. Try a smaller PNG, JPG, WebP, GIF, or SVG."
      return { ok: false, error: message }
    }

    return { ok: true, url: payload.url }
  } catch {
    return { ok: false, error: "Upload failed. Check your connection and try again." }
  }
}

function matchesFilter(item: CmsMediaItem, filter: MediaFilter): boolean {
  if (filter === "all") return true
  if (filter === "upload") return item.source === "upload"
  return item.category === filter
}

function matchesQuery(item: CmsMediaItem, query: string): boolean {
  if (!query) return true
  const categoryLabel = item.category ? CATEGORY_LABELS[item.category] : "uploaded"
  return (
    item.filename.toLowerCase().includes(query) ||
    item.url.toLowerCase().includes(query) ||
    (item.category?.toLowerCase().includes(query) ?? false) ||
    categoryLabel.toLowerCase().includes(query)
  )
}

export function MediaLibraryDialog({
  open,
  onOpenChange,
  selectedUrl,
  onSelect,
  onDeleted,
}: MediaLibraryDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadNotice, setUploadNotice] = useState<string | null>(null)
  const [media, setMedia] = useState<Array<CmsMediaItem>>([])
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<MediaFilter>("all")
  const [deletingItem, setDeletingItem] = useState<CmsMediaItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setUploadNotice(null)
    setSearch("")
    setFilter("all")
    adminListMedia()
      .then((items) => {
        if (!cancelled) setMedia(items)
      })
      .catch(() => {
        if (!cancelled) setError("Could not load media library.")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const counts = useMemo(() => {
    const next: Record<MediaFilter, number> = {
      all: media.length,
      upload: 0,
      "case-studies": 0,
      team: 0,
      partners: 0,
      editorial: 0,
      site: 0,
    }
    for (const item of media) {
      if (item.source === "upload") next.upload += 1
      if (item.category) next[item.category] += 1
    }
    return next
  }, [media])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return media.filter((item) => matchesFilter(item, filter) && matchesQuery(item, query))
  }, [media, filter, search])

  async function handleHeaderUpload(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0]
    event.target.value = ""
    if (!selected) return

    setError(null)
    setUploadNotice(null)
    setUploading(true)
    try {
      const result = await uploadImageFile(selected, false)
      if (!result.ok) {
        setError(result.error)
        return
      }
      const items = await adminListMedia()
      setMedia(items)
      setSearch("")
      if (filter !== "all" && filter !== "upload") {
        setFilter("upload")
      }
      setUploadNotice(`Uploaded “${selected.name}”. Click it below to insert.`)
    } catch {
      setError("Image uploaded, but the library could not refresh. Reopen to view it.")
    } finally {
      setUploading(false)
    }
  }

  async function confirmDeleteMedia() {
    if (!deletingItem) return
    setDeleting(true)
    setError(null)
    try {
      await adminDeleteMedia({ data: { id: deletingItem.id } })
      const removed = deletingItem
      setMedia((prev) => prev.filter((item) => item.id !== removed.id))
      onDeleted?.(removed)
      setDeletingItem(null)
    } catch {
      setError("Could not delete that image.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="ad-overlay" />
          <Dialog.Content className="ad ad-modal ad-modal-lg">
            <div className="ad-modal-head">
              <div>
                <Dialog.Title>Media library</Dialog.Title>
                <Dialog.Description>
                  Browse uploaded media and built-in site images, or upload a new file directly.
                </Dialog.Description>
              </div>
              <div className="ad-media-head-actions">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="sr-only-ad"
                  onChange={handleHeaderUpload}
                />
                <button
                  type="button"
                  className="dc-btn dc-btn-primary ad-btn-sm"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? <Loader2 className="ad-spin" aria-hidden /> : <Upload aria-hidden />}
                  {uploading ? "Uploading…" : "Upload image"}
                </button>
                <Dialog.Close className="ad-icon-btn" aria-label="Close media library">
                  <X aria-hidden />
                </Dialog.Close>
              </div>
            </div>

            <div className="ad-modal-body">
              <div className="ad-media-toolbar">
                <div className="ad-media-search-row">
                  <div className="ad-media-search">
                    <Search className="ad-media-search-icon" aria-hidden />
                    <input
                      type="text"
                      className="ad-input"
                      value={search}
                      placeholder="Search by filename, URL, or category…"
                      aria-label="Search media library"
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <button
                        type="button"
                        className="ad-media-search-clear"
                        aria-label="Clear search"
                        onClick={() => setSearch("")}
                      >
                        <X aria-hidden />
                      </button>
                    )}
                  </div>
                  {!loading && (
                    <span className="ad-media-count num">
                      {filtered.length === media.length
                        ? `${media.length} images`
                        : `${filtered.length} of ${media.length} images`}
                    </span>
                  )}
                </div>

                <div className="ad-media-pills" role="group" aria-label="Filter media by category">
                  {MEDIA_FILTERS.map((tab) => {
                    const active = filter === tab.id
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        className="ad-pill-btn ad-media-pill"
                        data-active={active ? "true" : undefined}
                        aria-pressed={active}
                        onClick={() => setFilter(tab.id)}
                      >
                        <span>{tab.label}</span>
                        <span className="ad-media-pill-count num">{counts[tab.id]}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <StatusNotice message={uploadNotice} onDismiss={() => setUploadNotice(null)} />
              {error && <FieldError message={error} />}

              {loading ? (
                <div className="ad-empty">
                  <p>Loading media library…</p>
                </div>
              ) : media.length === 0 ? (
                <div className="ad-empty">
                  <h3>No images yet</h3>
                  <p>Use “Upload image” above to add photos or logos. They will be saved here for reuse.</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="ad-empty">
                  <h3>No matching images</h3>
                  <p>Try a different search term or switch back to All images.</p>
                  <button
                    type="button"
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                    onClick={() => {
                      setSearch("")
                      setFilter("all")
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="ad-media-grid">
                  {filtered.map((item) => {
                    const selected = item.url === selectedUrl
                    return (
                      <div
                        key={item.id}
                        className="ad-media-card"
                        data-selected={selected ? "true" : undefined}
                        data-category={item.category}
                      >
                        <button
                          type="button"
                          className="ad-media-pick"
                          onClick={() => {
                            onSelect(item)
                            onOpenChange(false)
                          }}
                        >
                          <span className="ad-media-card-img">
                            <img src={item.url} alt={item.filename} loading="lazy" decoding="async" />
                          </span>
                          <span className="ad-media-card-name" title={item.filename}>
                            {item.filename}
                          </span>
                          <span className="ad-media-card-meta num">
                            {formatBytes(item.sizeBytes)}
                          </span>
                        </button>
                        {item.source === "upload" ? (
                          <button
                            type="button"
                            className="ad-media-del"
                            aria-label={`Delete ${item.filename}`}
                            title="Delete upload"
                            onClick={() => setDeletingItem(item)}
                          >
                            <Trash2 aria-hidden />
                          </button>
                        ) : (
                          <span className="ad-media-site-badge">Site asset</span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDelete
        open={Boolean(deletingItem)}
        onOpenChange={(nextOpen) => !deleting && !nextOpen && setDeletingItem(null)}
        noun="image"
        name={deletingItem?.filename ?? ""}
        busy={deleting}
        onConfirm={confirmDeleteMedia}
      />
    </>
  )
}

export function ImageField({
  label,
  value,
  onChange,
  error,
  required,
  hint,
  aspect = "landscape",
  objectPosition = "50% 50%",
  preserveTransparency = false,
}: ImageFieldProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewBroken, setPreviewBroken] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0]
    event.target.value = ""
    if (!selected) return

    setUploadError(null)
    setUploading(true)
    try {
      const result = await uploadImageFile(selected, preserveTransparency)
      if (!result.ok) {
        setUploadError(result.error)
        return
      }
      setPreviewBroken(false)
      onChange(result.url)
    } finally {
      setUploading(false)
    }
  }

  const combinedError = uploadError ?? error

  return (
    <div className="ad-field">
      <label className="ad-label" htmlFor={inputId}>
        {label}
        {required ? "" : " (optional)"}
      </label>

      <div className="ad-media-box" data-aspect={aspect}>
        <div className="ad-media-thumb" data-aspect={aspect}>
          {value && !previewBroken ? (
            <img
              src={value}
              alt=""
              style={{
                objectFit: aspect === "logo" ? "contain" : "cover",
                objectPosition,
              }}
              onError={() => setPreviewBroken(true)}
            />
          ) : (
            <span className="ad-media-placeholder" aria-hidden>
              <ImageIcon />
            </span>
          )}
        </div>

        <div className="ad-media-controls">
          <input
            id={inputId}
            type="text"
            className="ad-input"
            value={value}
            placeholder="/design/image.webp or https://…"
            aria-invalid={Boolean(combinedError)}
            aria-describedby={combinedError ? errorId : undefined}
            aria-required={required}
            autoComplete="off"
            onChange={(e) => {
              setPreviewBroken(false)
              setUploadError(null)
              onChange(e.target.value)
            }}
          />

          <div className="ad-media-actions">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="sr-only-ad"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? <Loader2 className="ad-spin" aria-hidden /> : <Upload aria-hidden />}
              {uploading ? "Uploading…" : "Upload image"}
            </button>
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              onClick={() => setLibraryOpen(true)}
            >
              <FolderOpen aria-hidden />
              Media library
            </button>
            {value && (
              <button
                type="button"
                className="dc-btn ad-btn-quiet ad-btn-sm"
                onClick={() => {
                  setPreviewBroken(false)
                  onChange("")
                }}
              >
                <X aria-hidden />
                Clear
              </button>
            )}
          </div>
          {hint && <span className="ad-hint">{hint}</span>}
        </div>
      </div>

      <FieldError message={combinedError} id={errorId} />

      <MediaLibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        selectedUrl={value}
        onSelect={(item) => {
          setPreviewBroken(false)
          setUploadError(null)
          onChange(item.url)
        }}
        onDeleted={(item) => {
          if (value === item.url) {
            onChange("")
          }
        }}
      />
    </div>
  )
}
