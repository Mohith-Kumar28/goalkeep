import {
  BlockquotePlugin,
  BoldPlugin,
  CodePlugin,
  H2Plugin,
  H3Plugin,
  H4Plugin,
  HorizontalRulePlugin,
  ItalicPlugin,
  StrikethroughPlugin,
  UnderlinePlugin,
} from '@platejs/basic-nodes/react'
import { unwrapLink, upsertLink } from '@platejs/link'
import { LinkPlugin } from '@platejs/link/react'
import { someList, toggleBulletedList, toggleNumberedList, unwrapList } from '@platejs/list-classic'
import {
  BulletedListPlugin,
  ListItemContentPlugin,
  ListItemPlugin,
  ListPlugin,
  NumberedListPlugin,
} from '@platejs/list-classic/react'
import { ImagePlugin } from '@platejs/media/react'
import {
  deleteColumn,
  deleteRow,
  deleteTable,
  insertTable,
  insertTableColumn,
  insertTableRow,
} from '@platejs/table'
import {
  TableCellHeaderPlugin,
  TableCellPlugin,
  TablePlugin,
  TableRowPlugin,
} from '@platejs/table/react'
import {
  Bold,
  Code,
  FolderOpen,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  MessageSquareQuote,
  Minus,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  Search,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
  Unlink,
  Upload,
  X,
} from 'lucide-react'
import { KEYS } from 'platejs'
import type { TElement, TRange } from 'platejs'
import {
  Plate,
  PlateContent,
  PlateElement,
  PlateLeaf,
  createPlatePlugin,
  useEditorRef,
  useEditorSelector,
  usePlateEditor,
} from 'platejs/react'
import type { PlateElementProps, PlateLeafProps } from 'platejs/react'
import { Dialog } from 'radix-ui'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  countRichDocWords,
  createEmptyRichDoc,
  estimateReadTime,
  isSafeRichUrl,
} from '@/lib/blog-rich-text'
import type { RichDoc, RichImageElement } from '@/lib/blog-rich-text'
import { adminListMedia } from '@/server/cms/admin-api'
import type { CmsMediaCategory, CmsMediaItem } from '@/server/cms/types'
import '@/styles/admin-rte.css'

const COMPRESS_THRESHOLD_BYTES = 450 * 1024
const TARGET_MAX_BYTES = 640 * 1024

type MediaFilter = 'all' | 'upload' | CmsMediaCategory

const MEDIA_FILTERS: ReadonlyArray<{ id: MediaFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'upload', label: 'Uploads' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'case-studies', label: 'Case studies' },
  { id: 'team', label: 'Team' },
  { id: 'partners', label: 'Partners' },
  { id: 'site', label: 'Site' },
]

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function compressUploadImage(
  file: File,
  maxWidth: number,
  quality: number,
): Promise<{ blob: Blob; filename: string } | null> {
  const imageUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not read image.'))
      el.src = imageUrl
    })

    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((out) => resolve(out), 'image/webp', quality)
    })
    if (!blob) return null

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image'
    return { blob, filename: `${baseName}.webp` }
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}

async function prepareImageUpload(file: File): Promise<{ file: Blob; filename: string }> {
  if (file.size <= COMPRESS_THRESHOLD_BYTES || file.type === 'image/svg+xml') {
    return { file, filename: file.name || 'image' }
  }
  const first = await compressUploadImage(file, 1600, 0.84)
  if (!first) return { file, filename: file.name || 'image' }
  if (first.blob.size <= TARGET_MAX_BYTES) {
    return { file: first.blob, filename: first.filename }
  }
  const second = await compressUploadImage(file, 1280, 0.72)
  if (second && second.blob.size < first.blob.size) {
    return { file: second.blob, filename: second.filename }
  }
  return { file: first.blob, filename: first.filename }
}

// --- Custom WYSIWYG Element & Leaf Renderers ---

function ParagraphElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="p" className="rte-p">
      {props.children}
    </PlateElement>
  )
}

function H2Element(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="h2" className="rte-h2">
      {props.children}
    </PlateElement>
  )
}

function H3Element(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="h3" className="rte-h3">
      {props.children}
    </PlateElement>
  )
}

function H4Element(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="h4" className="rte-h4">
      {props.children}
    </PlateElement>
  )
}

function BlockquoteElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="blockquote" className="rte-quote">
      {props.children}
    </PlateElement>
  )
}

function CalloutElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="div" className="rte-callout">
      {props.children}
    </PlateElement>
  )
}

function HrElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="div" className="rte-hr-wrap">
      <div contentEditable={false}>
        <hr className="rte-hr" />
      </div>
      {props.children}
    </PlateElement>
  )
}

function UlElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="ul" className="rte-ul">
      {props.children}
    </PlateElement>
  )
}

function OlElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="ol" className="rte-ol">
      {props.children}
    </PlateElement>
  )
}

function LiElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="li" className="rte-li">
      {props.children}
    </PlateElement>
  )
}

function LicElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="div" className="rte-lic">
      {props.children}
    </PlateElement>
  )
}

function LinkElement(props: PlateElementProps<TElement & { url?: string }>) {
  const url = typeof props.element.url === 'string' ? props.element.url : ''
  return (
    <PlateElement
      {...props}
      as="a"
      className="rte-link"
      attributes={{
        ...props.attributes,
        href: isSafeRichUrl(url, true) ? url : undefined,
        onClick: (event) => event.preventDefault(),
      }}
    >
      {props.children}
    </PlateElement>
  )
}

function TableElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="div" className="rte-table-wrap">
      <table className="rte-table">
        <tbody>{props.children}</tbody>
      </table>
    </PlateElement>
  )
}

function TableRowElement(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="tr" className="rte-tr">
      {props.children}
    </PlateElement>
  )
}

function TableHeaderCellElement(props: PlateElementProps<TElement & { colSpan?: number; rowSpan?: number }>) {
  return (
    <PlateElement
      {...props}
      as="th"
      className="rte-th"
      attributes={{
        ...props.attributes,
        colSpan: props.element.colSpan,
        rowSpan: props.element.rowSpan,
      }}
    >
      {props.children}
    </PlateElement>
  )
}

function TableCellElement(props: PlateElementProps<TElement & { colSpan?: number; rowSpan?: number }>) {
  return (
    <PlateElement
      {...props}
      as="td"
      className="rte-td"
      attributes={{
        ...props.attributes,
        colSpan: props.element.colSpan,
        rowSpan: props.element.rowSpan,
      }}
    >
      {props.children}
    </PlateElement>
  )
}

function ImageElement(props: PlateElementProps<RichImageElement & TElement>) {
  const editor = useEditorRef()
  const { element } = props
  const url = typeof element.url === 'string' ? element.url : ''
  const alt = typeof element.alt === 'string' ? element.alt : ''
  const caption = typeof element.caption === 'string' ? element.caption : ''

  function updateImageField(patch: Partial<Pick<RichImageElement, 'alt' | 'caption'>>) {
    const path = editor.api.findPath(element)
    if (!path) return
    editor.tf.setNodes(patch, { at: path })
  }

  function removeImage() {
    const path = editor.api.findPath(element)
    if (!path) return
    editor.tf.removeNodes({ at: path })
  }

  return (
    <PlateElement {...props} as="figure" className="rte-figure">
      <div contentEditable={false} className="rte-figure-card">
        <div className="rte-figure-media">
          {url ? (
            <img src={url} alt={alt} className="rte-figure-img" />
          ) : (
            <div className="rte-figure-empty">Image URL missing</div>
          )}
          <button
            type="button"
            className="rte-figure-remove"
            aria-label="Remove image"
            title="Remove image"
            onClick={removeImage}
          >
            <Trash2 aria-hidden />
            Remove
          </button>
        </div>

        <div className="rte-figure-fields">
          <label className="rte-figure-field">
            <span>Alt text</span>
            <input
              type="text"
              className="ad-input rte-figure-input"
              value={alt}
              maxLength={400}
              placeholder="Describe the image for screen readers"
              onChange={(e) => updateImageField({ alt: e.target.value })}
            />
          </label>
          <label className="rte-figure-field">
            <span>Caption (optional)</span>
            <input
              type="text"
              className="ad-input rte-figure-input"
              value={caption}
              maxLength={400}
              placeholder="Caption displayed beneath the image"
              onChange={(e) => updateImageField({ caption: e.target.value || undefined })}
            />
          </label>
        </div>
      </div>
      {props.children}
    </PlateElement>
  )
}

function BoldLeaf(props: PlateLeafProps) {
  return (
    <PlateLeaf {...props} as="strong">
      {props.children}
    </PlateLeaf>
  )
}

function ItalicLeaf(props: PlateLeafProps) {
  return (
    <PlateLeaf {...props} as="em">
      {props.children}
    </PlateLeaf>
  )
}

function UnderlineLeaf(props: PlateLeafProps) {
  return (
    <PlateLeaf {...props} as="u">
      {props.children}
    </PlateLeaf>
  )
}

function StrikethroughLeaf(props: PlateLeafProps) {
  return (
    <PlateLeaf {...props} as="s">
      {props.children}
    </PlateLeaf>
  )
}

function CodeLeaf(props: PlateLeafProps) {
  return (
    <PlateLeaf {...props} as="code" className="rte-code">
      {props.children}
    </PlateLeaf>
  )
}

const CalloutPlugin = createPlatePlugin({
  key: 'callout',
  node: {
    isElement: true,
    type: 'callout',
  },
}).withComponent(CalloutElement)

const EDITOR_PLUGINS = [
  H2Plugin.withComponent(H2Element),
  H3Plugin.withComponent(H3Element),
  H4Plugin.withComponent(H4Element),
  BlockquotePlugin.withComponent(BlockquoteElement),
  CalloutPlugin,
  HorizontalRulePlugin.withComponent(HrElement),
  BoldPlugin.withComponent(BoldLeaf),
  ItalicPlugin.withComponent(ItalicLeaf),
  UnderlinePlugin.withComponent(UnderlineLeaf),
  StrikethroughPlugin.withComponent(StrikethroughLeaf),
  CodePlugin.withComponent(CodeLeaf),
  LinkPlugin.configure({
    options: {
      isUrl: (text) => isSafeRichUrl(text, true),
    },
  }).withComponent(LinkElement),
  ListPlugin,
  BulletedListPlugin.withComponent(UlElement),
  NumberedListPlugin.withComponent(OlElement),
  ListItemPlugin.withComponent(LiElement),
  ListItemContentPlugin.withComponent(LicElement),
  TablePlugin.withComponent(TableElement),
  TableRowPlugin.withComponent(TableRowElement),
  TableCellHeaderPlugin.withComponent(TableHeaderCellElement),
  TableCellPlugin.withComponent(TableCellElement),
  ImagePlugin.withComponent(ImageElement),
]

// --- Image Picker Dialog ---

function InsertImageModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInsert: (image: { url: string; alt: string; caption?: string }) => void
}) {
  const urlInputId = useId()
  const altInputId = useId()
  const captionInputId = useId()
  const fileRef = useRef<HTMLInputElement>(null)

  const [url, setUrl] = useState('')
  const [alt, setAlt] = useState('')
  const [caption, setCaption] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const [media, setMedia] = useState<Array<CmsMediaItem>>([])
  const [mediaLoading, setMediaLoading] = useState(false)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<MediaFilter>('all')

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setMediaLoading(true)
    setMediaError(null)
    adminListMedia()
      .then((items) => {
        if (!cancelled) setMedia(items)
      })
      .catch(() => {
        if (!cancelled) setMediaError('Could not load existing media.')
      })
      .finally(() => {
        if (!cancelled) setMediaLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const filteredMedia = useMemo(() => {
    const query = search.trim().toLowerCase()
    return media.filter((item) => {
      if (filter === 'upload' && item.source !== 'upload') return false
      if (filter !== 'all' && filter !== 'upload' && item.category !== filter) return false
      if (query && !item.filename.toLowerCase().includes(query) && !item.url.toLowerCase().includes(query)) {
        return false
      }
      return true
    })
  }, [media, search, filter])

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0]
    event.target.value = ''
    if (!selected) return

    setFormError(null)
    setUploading(true)
    try {
      const prepared = await prepareImageUpload(selected)
      const form = new FormData()
      form.append('file', prepared.file, prepared.filename)

      const response = await fetch('/api/admin/media', {
        method: 'POST',
        body: form,
      })
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean
        url?: string
        error?: string
        errors?: Record<string, string>
      } | null

      if (!response.ok || !payload?.ok || !payload.url) {
        setFormError(
          payload?.error ??
            (payload?.errors ? Object.values(payload.errors)[0] : null) ??
            'Could not upload image. Try a smaller PNG, JPG, WebP, GIF, or SVG.',
        )
        return
      }

      setUrl(payload.url)
      if (!alt.trim()) {
        setAlt(selected.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim())
      }
      // Refresh library in background so the new upload is visible
      adminListMedia()
        .then((items) => setMedia(items))
        .catch(() => undefined)
    } catch {
      setFormError('Upload failed. Check your connection and try again.')
    } finally {
      setUploading(false)
    }
  }

  function handleSubmit() {
    const trimmedUrl = url.trim()
    if (!isSafeRichUrl(trimmedUrl, false)) {
      setFormError('Enter a valid image path (/design/…) or https:// URL.')
      return
    }
    onInsert({
      url: trimmedUrl,
      alt: alt.trim(),
      caption: caption.trim() || undefined,
    })
    setUrl('')
    setAlt('')
    setCaption('')
    setFormError(null)
    onOpenChange(false)
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ad-overlay" />
        <Dialog.Content className="ad ad-modal rte-img-modal">
          <div className="ad-modal-head">
            <div>
              <Dialog.Title>Insert image</Dialog.Title>
              <Dialog.Description>
                Upload a new photograph, pick from the media library, or paste an image URL.
              </Dialog.Description>
            </div>
            <Dialog.Close className="ad-icon-btn" aria-label="Close insert image dialog">
              <X aria-hidden />
            </Dialog.Close>
          </div>

          <div className="ad-modal-body rte-img-modal-body">
            <div className="rte-img-form">
              <div className="rte-img-preview-row">
                <div className="rte-img-preview">
                  {url && isSafeRichUrl(url, false) ? (
                    <img src={url} alt={alt || 'Selected preview'} />
                  ) : (
                    <span className="rte-img-preview-empty" aria-hidden>
                      <ImageIcon />
                    </span>
                  )}
                </div>

                <div className="rte-img-inputs">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor={urlInputId}>
                      Image URL
                    </label>
                    <input
                      id={urlInputId}
                      type="text"
                      className="ad-input"
                      value={url}
                      placeholder="/design/photo.webp or https://…"
                      onChange={(e) => {
                        setFormError(null)
                        setUrl(e.target.value)
                      }}
                    />
                  </div>

                  <div className="rte-img-upload-row">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                      className="sr-only-ad"
                      onChange={handleUpload}
                    />
                    <button
                      type="button"
                      className="dc-btn ad-btn-quiet ad-btn-sm"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                    >
                      {uploading ? <Loader2 className="ad-spin" aria-hidden /> : <Upload aria-hidden />}
                      {uploading ? 'Uploading…' : 'Upload image'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="ad-grid-2">
                <div className="ad-field">
                  <label className="ad-label" htmlFor={altInputId}>
                    Alt text
                  </label>
                  <input
                    id={altInputId}
                    type="text"
                    className="ad-input"
                    value={alt}
                    maxLength={400}
                    placeholder="Describe the photograph"
                    onChange={(e) => setAlt(e.target.value)}
                  />
                </div>
                <div className="ad-field">
                  <label className="ad-label" htmlFor={captionInputId}>
                    Caption (optional)
                  </label>
                  <input
                    id={captionInputId}
                    type="text"
                    className="ad-input"
                    value={caption}
                    maxLength={400}
                    placeholder="Shown below the image"
                    onChange={(e) => setCaption(e.target.value)}
                  />
                </div>
              </div>

              {formError && <p className="rte-inline-error">{formError}</p>}

              <div className="rte-img-submit-row">
                <button
                  type="button"
                  className="dc-btn ad-btn-quiet ad-btn-sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="dc-btn dc-btn-primary ad-btn-sm"
                  disabled={!url.trim()}
                  onClick={handleSubmit}
                >
                  Insert image
                </button>
              </div>
            </div>

            <div className="rte-library-section">
              <div className="rte-library-head">
                <span className="ad-label">
                  <FolderOpen aria-hidden className="rte-inline-icon" />
                  Browse existing media
                </span>
                <div className="rte-search-wrap">
                  <Search aria-hidden />
                  <input
                    type="search"
                    className="ad-input rte-search-input"
                    value={search}
                    placeholder="Search filename…"
                    aria-label="Search media library"
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="rte-filter-pills" role="tablist" aria-label="Filter media by category">
                {MEDIA_FILTERS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === entry.id}
                    className="rte-filter-pill"
                    data-active={filter === entry.id ? 'true' : undefined}
                    onClick={() => setFilter(entry.id)}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>

              {mediaError && <p className="rte-inline-error">{mediaError}</p>}

              {mediaLoading ? (
                <div className="rte-library-empty">Loading media library…</div>
              ) : filteredMedia.length === 0 ? (
                <div className="rte-library-empty">No matching images found.</div>
              ) : (
                <div className="rte-media-grid">
                  {filteredMedia.map((item) => {
                    const selected = item.url === url
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="rte-media-card"
                        data-selected={selected ? 'true' : undefined}
                        onClick={() => {
                          setFormError(null)
                          setUrl(item.url)
                          if (!alt.trim()) {
                            setAlt(item.filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim())
                          }
                        }}
                      >
                        <span className="rte-media-thumb">
                          <img src={item.url} alt={item.filename} loading="lazy" />
                        </span>
                        <span className="rte-media-name" title={item.filename}>
                          {item.filename}
                        </span>
                        <span className="rte-media-meta num">
                          {item.source === 'upload' ? formatFileSize(item.sizeBytes) : (item.category ?? 'site')}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// --- Toolbar ---

function EditorToolbar({
  onOpenImageModal,
  savedSelectionRef,
}: {
  onOpenImageModal: () => void
  savedSelectionRef: React.MutableRefObject<TRange | null>
}) {
  const editor = useEditorRef()
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)

  const state = useEditorSelector((ed) => {
    const marks = ed.api.marks() ?? {}
    const blockEntry = ed.api.block({ highest: false })
    const blockType = blockEntry ? String(blockEntry[0].type) : 'p'
    const isUl = someList(ed, KEYS.ulClassic)
    const isOl = someList(ed, KEYS.olClassic)
    const linkEntry = ed.api.above({ match: { type: KEYS.link } })
    const inTable = ed.api.some({ match: { type: KEYS.table } })

    return {
      blockType,
      bold: Boolean(marks.bold),
      italic: Boolean(marks.italic),
      underline: Boolean(marks.underline),
      strikethrough: Boolean(marks.strikethrough),
      code: Boolean(marks.code),
      isUl,
      isOl,
      inLink: Boolean(linkEntry),
      linkUrl: linkEntry && typeof linkEntry[0].url === 'string' ? linkEntry[0].url : '',
      inTable,
      canUndo: ed.history.undos.length > 0,
      canRedo: ed.history.redos.length > 0,
    }
  }, [])

  function setBlockType(type: 'p' | 'h2' | 'h3' | 'blockquote' | 'callout') {
    if (state.isUl || state.isOl) {
      unwrapList(editor)
    }
    if (type === 'p') {
      editor.tf.setNodes({ type: 'p' })
    } else {
      editor.tf.toggleBlock(type)
    }
    editor.tf.focus()
  }

  function toggleMark(mark: 'bold' | 'italic' | 'underline' | 'strikethrough' | 'code') {
    editor.tf.toggleMark(mark)
    editor.tf.focus()
  }

  function handleBulletList() {
    toggleBulletedList(editor)
    editor.tf.focus()
  }

  function handleNumberedList() {
    toggleNumberedList(editor)
    editor.tf.focus()
  }

  function openLinkPopover() {
    savedSelectionRef.current = editor.selection ? { ...editor.selection } : null
    setLinkUrl(state.linkUrl || 'https://')
    setLinkError(null)
    setLinkPopoverOpen(true)
    setTimeout(() => {
      linkInputRef.current?.focus()
      linkInputRef.current?.select()
    }, 0)
  }

  function applyLink() {
    const trimmed = linkUrl.trim()
    if (!isSafeRichUrl(trimmed, true)) {
      setLinkError('Enter a valid path (/…), #anchor, or https:// URL.')
      return
    }
    if (savedSelectionRef.current) {
      editor.tf.select(savedSelectionRef.current)
    }
    upsertLink(editor, { url: trimmed, skipValidation: true })
    setLinkPopoverOpen(false)
    setLinkError(null)
    editor.tf.focus()
  }

  function removeLink() {
    if (savedSelectionRef.current) {
      editor.tf.select(savedSelectionRef.current)
    }
    unwrapLink(editor)
    setLinkPopoverOpen(false)
    setLinkError(null)
    editor.tf.focus()
  }

  function handleInsertTable() {
    insertTable(editor, { rowCount: 3, colCount: 3, header: true })
    editor.tf.focus()
  }

  function handleInsertHr() {
    editor.tf.insertNodes([
      { type: 'hr', children: [{ text: '' }] },
      { type: 'p', children: [{ text: '' }] },
    ])
    editor.tf.focus()
  }

  function openImagePicker() {
    savedSelectionRef.current = editor.selection ? { ...editor.selection } : null
    onOpenImageModal()
  }

  const preventFocusLoss = (event: React.MouseEvent) => {
    event.preventDefault()
  }

  return (
    <div className="rte-toolbar-wrap">
      <div className="rte-toolbar" role="toolbar" aria-label="Article formatting">
        {/* Block types */}
        <div className="rte-group" role="group" aria-label="Text style">
          <button
            type="button"
            className="rte-btn"
            title="Paragraph"
            aria-label="Paragraph"
            aria-pressed={state.blockType === 'p' && !state.isUl && !state.isOl}
            data-active={state.blockType === 'p' && !state.isUl && !state.isOl ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => setBlockType('p')}
          >
            <Pilcrow aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Heading 2"
            aria-label="Heading 2"
            aria-pressed={state.blockType === 'h2'}
            data-active={state.blockType === 'h2' ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => setBlockType('h2')}
          >
            <Heading2 aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Heading 3"
            aria-label="Heading 3"
            aria-pressed={state.blockType === 'h3'}
            data-active={state.blockType === 'h3' ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => setBlockType('h3')}
          >
            <Heading3 aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Pull quote"
            aria-label="Pull quote"
            aria-pressed={state.blockType === 'blockquote'}
            data-active={state.blockType === 'blockquote' ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => setBlockType('blockquote')}
          >
            <Quote aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn rte-btn-label"
            title="Callout box"
            aria-label="Callout box"
            aria-pressed={state.blockType === 'callout'}
            data-active={state.blockType === 'callout' ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => setBlockType('callout')}
          >
            <MessageSquareQuote aria-hidden />
            <span>Callout</span>
          </button>
        </div>

        <span className="rte-sep" aria-hidden />

        {/* Inline marks */}
        <div className="rte-group" role="group" aria-label="Inline formatting">
          <button
            type="button"
            className="rte-btn"
            title="Bold (Cmd+B)"
            aria-label="Bold"
            aria-pressed={state.bold}
            data-active={state.bold ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => toggleMark('bold')}
          >
            <Bold aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Italic (Cmd+I)"
            aria-label="Italic"
            aria-pressed={state.italic}
            data-active={state.italic ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => toggleMark('italic')}
          >
            <Italic aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Underline (Cmd+U)"
            aria-label="Underline"
            aria-pressed={state.underline}
            data-active={state.underline ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => toggleMark('underline')}
          >
            <Underline aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Strikethrough"
            aria-label="Strikethrough"
            aria-pressed={state.strikethrough}
            data-active={state.strikethrough ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => toggleMark('strikethrough')}
          >
            <Strikethrough aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Inline code"
            aria-label="Inline code"
            aria-pressed={state.code}
            data-active={state.code ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => toggleMark('code')}
          >
            <Code aria-hidden />
          </button>
        </div>

        <span className="rte-sep" aria-hidden />

        {/* Lists */}
        <div className="rte-group" role="group" aria-label="Lists">
          <button
            type="button"
            className="rte-btn"
            title="Bullet list"
            aria-label="Bullet list"
            aria-pressed={state.isUl}
            data-active={state.isUl ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={handleBulletList}
          >
            <List aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Numbered list"
            aria-label="Numbered list"
            aria-pressed={state.isOl}
            data-active={state.isOl ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={handleNumberedList}
          >
            <ListOrdered aria-hidden />
          </button>
        </div>

        <span className="rte-sep" aria-hidden />

        {/* Insert controls */}
        <div className="rte-group" role="group" aria-label="Insert">
          <button
            type="button"
            className="rte-btn"
            title={state.inLink ? 'Edit link' : 'Insert link'}
            aria-label={state.inLink ? 'Edit link' : 'Insert link'}
            aria-pressed={state.inLink || linkPopoverOpen}
            data-active={state.inLink || linkPopoverOpen ? 'true' : undefined}
            onMouseDown={preventFocusLoss}
            onClick={() => (linkPopoverOpen ? setLinkPopoverOpen(false) : openLinkPopover())}
          >
            <Link2 aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Insert table (3×3)"
            aria-label="Insert table"
            onMouseDown={preventFocusLoss}
            onClick={handleInsertTable}
          >
            <TableIcon aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Insert image"
            aria-label="Insert image"
            onMouseDown={preventFocusLoss}
            onClick={openImagePicker}
          >
            <ImageIcon aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Insert horizontal divider"
            aria-label="Insert horizontal divider"
            onMouseDown={preventFocusLoss}
            onClick={handleInsertHr}
          >
            <Minus aria-hidden />
          </button>
        </div>

        <span className="rte-sep" aria-hidden />

        {/* History */}
        <div className="rte-group" role="group" aria-label="History">
          <button
            type="button"
            className="rte-btn"
            title="Undo (Cmd+Z)"
            aria-label="Undo"
            disabled={!state.canUndo}
            onMouseDown={preventFocusLoss}
            onClick={() => {
              editor.tf.undo()
              editor.tf.focus()
            }}
          >
            <Undo2 aria-hidden />
          </button>
          <button
            type="button"
            className="rte-btn"
            title="Redo (Cmd+Shift+Z)"
            aria-label="Redo"
            disabled={!state.canRedo}
            onMouseDown={preventFocusLoss}
            onClick={() => {
              editor.tf.redo()
              editor.tf.focus()
            }}
          >
            <Redo2 aria-hidden />
          </button>
        </div>
      </div>

      {/* Inline Link Popover */}
      {linkPopoverOpen && (
        <div className="rte-link-bar" role="region" aria-label="Link URL">
          <Link2 aria-hidden className="rte-link-bar-icon" />
          <input
            ref={linkInputRef}
            type="url"
            className="ad-input rte-link-input"
            value={linkUrl}
            placeholder="https://… or /case-studies/…"
            aria-label="Link URL"
            onChange={(e) => {
              setLinkError(null)
              setLinkUrl(e.target.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyLink()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setLinkPopoverOpen(false)
                editor.tf.focus()
              }
            }}
          />
          <button type="button" className="dc-btn dc-btn-primary ad-btn-sm" onClick={applyLink}>
            Apply
          </button>
          {state.inLink && (
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              title="Remove link"
              onClick={removeLink}
            >
              <Unlink aria-hidden />
              Remove
            </button>
          )}
          <button
            type="button"
            className="ad-icon-btn"
            aria-label="Close link bar"
            onClick={() => {
              setLinkPopoverOpen(false)
              editor.tf.focus()
            }}
          >
            <X aria-hidden />
          </button>
          {linkError && <p className="rte-inline-error rte-link-error">{linkError}</p>}
        </div>
      )}

      {/* Contextual Table Controls */}
      {state.inTable && (
        <div className="rte-table-bar" role="toolbar" aria-label="Table controls">
          <span className="rte-table-bar-label">Table</span>
          <button
            type="button"
            className="rte-table-btn"
            onMouseDown={preventFocusLoss}
            onClick={() => {
              insertTableRow(editor)
              editor.tf.focus()
            }}
          >
            <Plus aria-hidden />
            Row
          </button>
          <button
            type="button"
            className="rte-table-btn"
            onMouseDown={preventFocusLoss}
            onClick={() => {
              deleteRow(editor)
              editor.tf.focus()
            }}
          >
            <Minus aria-hidden />
            Row
          </button>
          <button
            type="button"
            className="rte-table-btn"
            onMouseDown={preventFocusLoss}
            onClick={() => {
              insertTableColumn(editor)
              editor.tf.focus()
            }}
          >
            <Plus aria-hidden />
            Col
          </button>
          <button
            type="button"
            className="rte-table-btn"
            onMouseDown={preventFocusLoss}
            onClick={() => {
              deleteColumn(editor)
              editor.tf.focus()
            }}
          >
            <Minus aria-hidden />
            Col
          </button>
          <button
            type="button"
            className="rte-table-btn rte-table-btn-danger"
            onMouseDown={preventFocusLoss}
            onClick={() => {
              deleteTable(editor)
              editor.tf.focus()
            }}
          >
            <Trash2 aria-hidden />
            Delete table
          </button>
        </div>
      )}
    </div>
  )
}

// --- Client-only Plate Instance ---

function BlogRichEditorClient({
  initialValue,
  onChange,
  invalid,
}: {
  initialValue: RichDoc
  onChange: (nextDoc: RichDoc) => void
  invalid?: boolean
}) {
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [wordCount, setWordCount] = useState(() => countRichDocWords(initialValue))
  const [readEstimate, setReadEstimate] = useState(() => estimateReadTime(initialValue))
  const savedSelectionRef = useRef<TRange | null>(null)

  const safeInitial = useMemo(
    () => (initialValue.length > 0 ? initialValue : createEmptyRichDoc()),
    [initialValue],
  )

  const editor = usePlateEditor({
    plugins: EDITOR_PLUGINS,
    override: {
      components: {
        [KEYS.p]: ParagraphElement,
      },
    },
    value: safeInitial as unknown as Array<TElement>,
  })

  function handleInsertImage(image: { url: string; alt: string; caption?: string }) {
    if (savedSelectionRef.current) {
      try {
        editor.tf.select(savedSelectionRef.current)
      } catch {
        // Saved selection may no longer be valid; insert at current position.
      }
    }
    const imgNode: TElement = {
      type: 'img',
      url: image.url,
      alt: image.alt,
      ...(image.caption ? { caption: image.caption } : {}),
      children: [{ text: '' }],
    }
    editor.tf.insertNodes([imgNode, { type: 'p', children: [{ text: '' }] }])
    editor.tf.focus()
  }

  return (
    <div className="rte-shell" data-invalid={invalid ? 'true' : undefined}>
      <Plate
        editor={editor}
        onChange={({ value, editor: ed }) => {
          const docChanged = ed.operations.some((op) => op.type !== 'set_selection')
          if (!docChanged) return
          const nextDoc = value as unknown as RichDoc
          setWordCount(countRichDocWords(nextDoc))
          setReadEstimate(estimateReadTime(nextDoc))
          onChange(nextDoc)
        }}
      >
        <EditorToolbar
          onOpenImageModal={() => setImageModalOpen(true)}
          savedSelectionRef={savedSelectionRef}
        />

        <div className="rte-canvas">
          <PlateContent
            className="rte-content"
            placeholder="Write your article here… Use the toolbar above for headings, quotes, callouts, lists, tables, and images."
            spellCheck
          />
        </div>

        <div className="rte-footer">
          <span className="num">
            {wordCount} {wordCount === 1 ? 'word' : 'words'} · {readEstimate}
          </span>
          <span className="rte-footer-tip">
            Tip: Select text for links and marks, or click inside a table to add or remove rows and columns.
          </span>
        </div>
      </Plate>

      <InsertImageModal
        open={imageModalOpen}
        onOpenChange={setImageModalOpen}
        onInsert={handleInsertImage}
      />
    </div>
  )
}

// --- SSR-safe Export ---

export function BlogRichEditor({
  initialValue,
  onChange,
  invalid,
}: {
  initialValue: RichDoc
  onChange: (nextDoc: RichDoc) => void
  invalid?: boolean
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="rte-shell rte-loading" aria-busy="true">
        <div className="rte-toolbar-skeleton" aria-hidden />
        <div className="rte-loading-body">Loading rich text editor…</div>
      </div>
    )
  }

  return <BlogRichEditorClient initialValue={initialValue} onChange={onChange} invalid={invalid} />
}
