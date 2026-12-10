import { AlertCircle, Check, GripVertical, X } from "lucide-react"
import { useState } from "react"
import type { DragEvent, KeyboardEvent } from "react"
import type { Tone } from "@/components/design/tones"

export const TONE_OPTIONS: ReadonlyArray<{ value: Tone; label: string }> = [
  { value: "gold", label: "Gold" },
  { value: "blue", label: "Blue" },
  { value: "teal", label: "Teal" },
  { value: "coral", label: "Coral" },
]

export const OUTCOME_TONE_OPTIONS: ReadonlyArray<{ value: Exclude<Tone, "coral">; label: string }> = [
  { value: "blue", label: "Blue" },
  { value: "teal", label: "Teal" },
  { value: "gold", label: "Gold" },
]

export const FOCAL_PRESETS: ReadonlyArray<{ label: string; value: string }> = [
  { label: "Top", value: "50% 20%" },
  { label: "Upper", value: "50% 30%" },
  { label: "Center", value: "50% 50%" },
  { label: "Lower", value: "50% 70%" },
]

export function arrayMove<T>(list: ReadonlyArray<T>, from: number, to: number): Array<T> {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) {
    return [...list]
  }
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function slugifyText(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FieldError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null
  return (
    <p id={id} className="ad-error" role="alert">
      <AlertCircle aria-hidden />
      {message}
    </p>
  )
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p className="ad-error ad-form-error" role="alert">
      <AlertCircle aria-hidden />
      {message}
    </p>
  )
}

export function StatusNotice({ message, onDismiss }: { message: string | null; onDismiss: () => void }) {
  if (!message) return null
  return (
    <p className="ad-notice" role="status">
      <Check aria-hidden />
      <span>{message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss notice">
        <X aria-hidden style={{ width: 16, height: 16 }} />
      </button>
    </p>
  )
}

export function CmsToggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
  id,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  hint?: string
  disabled?: boolean
  id?: string
}) {
  return (
    <div className="ad-toggle-row">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className="ad-toggle"
        data-checked={checked ? "true" : "false"}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="ad-toggle-thumb" />
      </button>
      <div className="ad-toggle-copy">
        <label htmlFor={id} className="ad-toggle-label" onClick={() => !disabled && onChange(!checked)}>
          {label}
        </label>
        {hint && <span className="ad-hint">{hint}</span>}
      </div>
    </div>
  )
}

/**
 * Drag-and-drop reordering for one list. Spread `rowProps(i)` on each row and render
 * `<DragHandle {...handleProps(i, total, label)} />` inside it. The handle also moves
 * its row with the up and down arrow keys, so the list stays keyboard-reachable.
 */
export function useDragReorder(onMove: (from: number, to: number) => void, disabled = false) {
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const end = () => {
    setFrom(null)
    setOver(null)
  }

  return {
    rowProps: (index: number) => ({
      "data-drag-row": "",
      "data-dragging": from === index ? "true" : undefined,
      "data-drop": from !== null && over === index && from !== index ? (from < index ? "after" : "before") : undefined,
      onDragOver: (event: DragEvent) => {
        if (from === null) return
        event.preventDefault()
        event.dataTransfer.dropEffect = "move"
        if (over !== index) setOver(index)
      },
      onDrop: (event: DragEvent) => {
        if (from === null) return
        event.preventDefault()
        if (from !== index) onMove(from, index)
        end()
      },
    }),
    handleProps: (index: number, total: number, label = "item") => ({
      label,
      disabled,
      onDragStart: (event: DragEvent<HTMLButtonElement>) => {
        // Firefox only starts a drag once data is set; a private type keeps it out of text inputs.
        event.dataTransfer.setData("application/x-cms-reorder", String(index))
        event.dataTransfer.effectAllowed = "move"
        const row = event.currentTarget.closest("[data-drag-row]")
        if (row) event.dataTransfer.setDragImage(row, 24, 24)
        setFrom(index)
      },
      onDragEnd: end,
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        const to = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : null
        if (to === null) return
        event.preventDefault()
        if (to < 0 || to >= total) return
        const list = event.currentTarget.closest("[data-drag-row]")?.parentElement
        onMove(index, to)
        // Rows keyed by index don't move in the DOM, so send focus to the row's new slot.
        requestAnimationFrame(() =>
          list?.querySelectorAll(":scope > [data-drag-row]")[to]?.querySelector<HTMLElement>(".ad-drag-handle")?.focus(),
        )
      },
    }),
  }
}

export function DragHandle({
  label,
  disabled,
  onDragStart,
  onDragEnd,
  onKeyDown,
}: {
  label: string
  disabled?: boolean
  onDragStart: (event: DragEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}) {
  return (
    <button
      type="button"
      className="ad-icon-btn ad-drag-handle"
      draggable={!disabled}
      disabled={disabled}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onKeyDown={onKeyDown}
      aria-label={`Reorder ${label}. Drag, or press the up and down arrow keys.`}
      title="Drag to reorder"
    >
      <GripVertical aria-hidden />
    </button>
  )
}
