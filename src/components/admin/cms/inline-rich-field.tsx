import { Bold, Italic, Link2 } from "lucide-react"
import { useId, useRef, useState } from "react"
import { FieldError } from "./ui"

export type InlineRichFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  hint?: string
  multiline?: boolean
  allowLinks?: boolean
  rows?: number
  placeholder?: string
  maxLength?: number
}

export function InlineRichField({
  label,
  value,
  onChange,
  error,
  required,
  hint,
  multiline = false,
  allowLinks = false,
  rows = 4,
  placeholder,
  maxLength,
}: InlineRichFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState("")
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 })

  function wrapTag(openTag: string, closeTag: string, fallbackText: string) {
    const el = inputRef.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const selected = value.slice(start, end) || fallbackText
    const next = `${value.slice(0, start)}${openTag}${selected}${closeTag}${value.slice(end)}`
    onChange(next)
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      const cursorStart = start + openTag.length
      el.setSelectionRange(cursorStart, cursorStart + selected.length)
    })
  }

  function startLink() {
    const el = inputRef.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    setSelectionRange({ start, end })
    setLinkUrl("https://")
    setLinkOpen(true)
  }

  function insertLink() {
    const href = linkUrl.trim()
    if (!href) {
      setLinkOpen(false)
      return
    }
    const { start, end } = selectionRange
    const selected = value.slice(start, end) || "link text"
    const safeHref = href.replace(/"/g, "&quot;")
    const inserted = `<a href="${safeHref}">${selected}</a>`
    const next = `${value.slice(0, start)}${inserted}${value.slice(end)}`
    onChange(next)
    setLinkOpen(false)
    setLinkUrl("")
    requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
  }

  const defaultHint = allowLinks
    ? "Select words and click Italic, Bold, or Link to format text."
    : "Wrap words in <em>…</em> (or select text and click Italic) for italic emphasis."

  return (
    <div className="ad-field">
      <div className="ad-rich-head">
        <label className="ad-label" htmlFor={id}>
          {label}
          {required ? "" : " (optional)"}
        </label>
        <div className="ad-rich-tools" role="toolbar" aria-label={`Format ${label}`}>
          <button
            type="button"
            className="ad-rich-btn"
            onClick={() => wrapTag("<em>", "</em>", "italic text")}
            title="Italic emphasis (<em>)"
          >
            <Italic aria-hidden />
            <span>Italic</span>
          </button>
          <button
            type="button"
            className="ad-rich-btn"
            onClick={() => wrapTag("<strong>", "</strong>", "bold text")}
            title="Bold text (<strong>)"
          >
            <Bold aria-hidden />
            <span>Bold</span>
          </button>
          {allowLinks && (
            <button
              type="button"
              className="ad-rich-btn"
              onClick={startLink}
              title="Insert link (<a href>)"
            >
              <Link2 aria-hidden />
              <span>Link</span>
            </button>
          )}
        </div>
      </div>

      {linkOpen && (
        <div className="ad-link-popover">
          <input
            type="url"
            className="ad-input"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.org or /case-studies"
            aria-label="Link URL"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                insertLink()
              } else if (e.key === "Escape") {
                setLinkOpen(false)
              }
            }}
          />
          <button type="button" className="dc-btn dc-btn-primary ad-btn-sm" onClick={insertLink}>
            Insert
          </button>
          <button type="button" className="dc-btn ad-btn-quiet ad-btn-sm" onClick={() => setLinkOpen(false)}>
            Cancel
          </button>
        </div>
      )}

      {multiline ? (
        <textarea
          ref={(node) => {
            inputRef.current = node
          }}
          id={id}
          className="ad-textarea ad-textarea-sm"
          rows={rows}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-required={required}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          ref={(node) => {
            inputRef.current = node
          }}
          id={id}
          type="text"
          className="ad-input"
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-required={required}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      <span className="ad-hint">{hint ?? defaultHint}</span>
      <FieldError message={error} id={errorId} />
    </div>
  )
}
