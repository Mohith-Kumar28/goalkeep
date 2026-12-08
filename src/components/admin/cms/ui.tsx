import { AlertCircle, ArrowDown, ArrowUp, Check, X } from "lucide-react"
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

export function ReorderButtons({
  index,
  total,
  disabled,
  onMoveUp,
  onMoveDown,
  label = "item",
}: {
  index: number
  total: number
  disabled?: boolean
  onMoveUp: () => void
  onMoveDown: () => void
  label?: string
}) {
  return (
    <div className="ad-reorder">
      <button
        type="button"
        className="ad-icon-btn"
        onClick={onMoveUp}
        disabled={disabled || index <= 0}
        aria-label={`Move ${label} up`}
        title="Move up"
      >
        <ArrowUp aria-hidden />
      </button>
      <button
        type="button"
        className="ad-icon-btn"
        onClick={onMoveDown}
        disabled={disabled || index >= total - 1}
        aria-label={`Move ${label} down`}
        title="Move down"
      >
        <ArrowDown aria-hidden />
      </button>
    </div>
  )
}
