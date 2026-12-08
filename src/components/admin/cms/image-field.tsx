import { Dialog } from "radix-ui"
import { FolderOpen, Image as ImageIcon, Loader2, Trash2, Upload, X } from "lucide-react"
import { useId, useRef, useState } from "react"
import type { ChangeEvent } from "react"
import { adminDeleteMedia, adminListMedia } from "@/server/cms/admin-api"
import type { CmsMediaItem } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { FieldError, formatBytes } from "./ui"

const COMPRESS_THRESHOLD_BYTES = 450 * 1024
const TARGET_MAX_BYTES = 640 * 1024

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
  const [libraryLoading, setLibraryLoading] = useState(false)
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [media, setMedia] = useState<Array<CmsMediaItem>>([])
  const [deletingItem, setDeletingItem] = useState<CmsMediaItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0]
    event.target.value = ""
    if (!selected) return

    setUploadError(null)
    setUploading(true)
    try {
      const prepared = await prepareUpload(selected, preserveTransparency)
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
        setUploadError(message)
        return
      }

      setPreviewBroken(false)
      onChange(payload.url)
    } catch {
      setUploadError("Upload failed. Check your connection and try again.")
    } finally {
      setUploading(false)
    }
  }

  async function openLibrary() {
    setLibraryOpen(true)
    setLibraryLoading(true)
    setLibraryError(null)
    try {
      const items = await adminListMedia()
      setMedia(items)
    } catch {
      setLibraryError("Could not load media library.")
    } finally {
      setLibraryLoading(false)
    }
  }

  async function confirmDeleteMedia() {
    if (!deletingItem) return
    setDeleting(true)
    try {
      await adminDeleteMedia({ data: { id: deletingItem.id } })
      setMedia((prev) => prev.filter((item) => item.id !== deletingItem.id))
      if (value === deletingItem.url) {
        onChange("")
      }
      setDeletingItem(null)
    } catch {
      setLibraryError("Could not delete that image.")
    } finally {
      setDeleting(false)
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
              onClick={openLibrary}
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

      <Dialog.Root open={libraryOpen} onOpenChange={setLibraryOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="ad-overlay" />
          <Dialog.Content className="ad ad-modal">
            <div className="ad-modal-head">
              <div>
                <Dialog.Title>Media library</Dialog.Title>
                <Dialog.Description>
                  Pick a previously uploaded image or remove unused uploads.
                </Dialog.Description>
              </div>
              <Dialog.Close className="ad-icon-btn" aria-label="Close media library">
                <X aria-hidden />
              </Dialog.Close>
            </div>

            <div className="ad-modal-body">
              {libraryError && <FieldError message={libraryError} />}
              {libraryLoading ? (
                <div className="ad-empty">
                  <p>Loading uploaded images…</p>
                </div>
              ) : media.length === 0 ? (
                <div className="ad-empty">
                  <h3>No uploaded images yet</h3>
                  <p>Use “Upload image” to add photos or logos. They will be saved here for reuse.</p>
                </div>
              ) : (
                <div className="ad-media-grid">
                  {media.map((item) => {
                    const selected = item.url === value
                    return (
                      <div key={item.id} className="ad-media-card" data-selected={selected ? "true" : undefined}>
                        <button
                          type="button"
                          className="ad-media-pick"
                          onClick={() => {
                            setPreviewBroken(false)
                            setUploadError(null)
                            onChange(item.url)
                            setLibraryOpen(false)
                          }}
                        >
                          <span className="ad-media-card-img">
                            <img src={item.url} alt={item.filename} loading="lazy" />
                          </span>
                          <span className="ad-media-card-name" title={item.filename}>
                            {item.filename}
                          </span>
                          <span className="ad-media-card-meta num">
                            {formatBytes(item.sizeBytes)}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="ad-media-del"
                          aria-label={`Delete ${item.filename}`}
                          title="Delete upload"
                          onClick={() => setDeletingItem(item)}
                        >
                          <Trash2 aria-hidden />
                        </button>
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
        onOpenChange={(open) => !deleting && !open && setDeletingItem(null)}
        noun="image"
        name={deletingItem?.filename ?? ""}
        busy={deleting}
        onConfirm={confirmDeleteMedia}
      />
    </div>
  )
}
