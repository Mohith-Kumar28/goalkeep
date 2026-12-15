import { useRouter } from "@tanstack/react-router"
import { CalendarClock, Check, ExternalLink, X } from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import { adminSaveProgramDate } from "@/server/cms/admin-api"
import { defaultProgramBadge, formatReadableDate, programBadge } from "@/server/cms/types"
import type { CmsProgramDate } from "@/server/cms/types"
import { CmsToggle, FieldError, FormError, StatusNotice } from "./ui"

const PROGRAM_PUBLIC_URL: Record<string, string> = {
  kickstarter: "/programs/kickstarter",
  "data-literacy": "/programs/data-literacy",
}

export function DatesEditor({ initialDates }: { initialDates: Array<CmsProgramDate> }) {
  const [dates, setDates] = useState<Array<CmsProgramDate>>(initialDates)

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Program dates &amp; deadlines</h1>
          <p>
            Update cohort timelines, hero badges, at-a-glance lines, and application links for Goalkeep’s programs.
          </p>
        </div>
      </header>

      <div className="ad-stack">
        {dates.map((program) => (
          <ProgramDateCard
            key={program.programKey}
            program={program}
            onSaved={(updated) =>
              setDates((prev) =>
                prev.map((entry) => (entry.programKey === updated.programKey ? updated : entry)),
              )
            }
          />
        ))}
      </div>
    </>
  )
}

function ProgramDateCard({
  program,
  onSaved,
}: {
  program: CmsProgramDate
  onSaved: (updated: CmsProgramDate) => void
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<CmsProgramDate>(program)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const publicUrl = PROGRAM_PUBLIC_URL[program.programKey]
  const formattedDeadline = formatReadableDate(draft.deadlineDate)
  const autoBadge = defaultProgramBadge(draft)
  const hasCustomBadge = draft.heroBadge.trim().length > 0

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setErrors({})
    setNotice(null)
    try {
      const result = await adminSaveProgramDate({
        data: {
          programKey: draft.programKey,
          programName: draft.programName,
          cohortLabel: draft.cohortLabel,
          deadlineDate: draft.deadlineDate,
          heroBadge: draft.heroBadge,
          glanceText: draft.glanceText,
          primaryCtaLabel: draft.primaryCtaLabel,
          applyUrl: draft.applyUrl,
          applicationsOpen: draft.applicationsOpen,
        },
      })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      setDraft(result.item)
      onSaved(result.item)
      setNotice(`Saved ${result.item.programName} dates.`)
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save program dates. Try again." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="ad-card" onSubmit={save} noValidate>
      <div className="ad-card-head">
        <div className="ad-tile-top">
          <CalendarClock aria-hidden />
          <h2>{draft.programName || program.programKey}</h2>
        </div>
        <div className="ad-actions" style={{ alignItems: "center" }}>
          <span className="ad-chip" data-tone={draft.applicationsOpen ? "teal" : "gold"}>
            {draft.applicationsOpen ? "Applications open" : "Applications closed"}
          </span>
          {publicUrl && (
            <a href={publicUrl} target="_blank" rel="noreferrer" className="dc-btn ad-btn-quiet ad-btn-sm">
              <ExternalLink aria-hidden />
              View page
            </a>
          )}
        </div>
      </div>

      <div className="ad-form-fields">
        <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
        <FormError message={errors._form} />

        <div className="ad-preview-badge-row">
          <span className="ad-label">Hero badge preview</span>
          <div className="ad-preview-badge" data-open={draft.applicationsOpen ? "true" : "false"}>
            <span className="ad-preview-badge-dot" aria-hidden />
            <span>{programBadge(draft)}</span>
          </div>
          <span className="ad-hint">
            {hasCustomBadge
              ? "Showing your custom hero top line. Clear the Hero top line field below to auto-generate."
              : "Auto-generated from the program name and application deadline (or cohort start date if no deadline is set)."}
          </span>
        </div>

        <CmsToggle
          id={`open-${program.programKey}`}
          checked={draft.applicationsOpen}
          onChange={(applicationsOpen) => setDraft((prev) => ({ ...prev, applicationsOpen }))}
          label="Applications currently open"
          hint="Switch off between cohorts to update badge styling and status."
        />

        <div className="ad-field">
          <label className="ad-label" htmlFor={`name-${program.programKey}`}>
            Program name
          </label>
          <input
            id={`name-${program.programKey}`}
            type="text"
            className="ad-input"
            value={draft.programName}
            maxLength={120}
            aria-invalid={Boolean(errors.programName)}
            onChange={(e) => setDraft((prev) => ({ ...prev, programName: e.target.value }))}
          />
          <FieldError message={errors.programName} />
        </div>

        <div className="ad-grid-2">
          <div className="ad-field">
            <label className="ad-label" htmlFor={`deadline-${program.programKey}`}>
              Application deadline date
            </label>
            <div className="ad-inline-input">
              <input
                id={`deadline-${program.programKey}`}
                type="date"
                className="ad-input"
                value={draft.deadlineDate}
                aria-invalid={Boolean(errors.deadlineDate)}
                onChange={(e) => setDraft((prev) => ({ ...prev, deadlineDate: e.target.value }))}
              />
              {draft.deadlineDate && (
                <button
                  type="button"
                  className="dc-btn ad-btn-quiet ad-btn-sm"
                  onClick={() => setDraft((prev) => ({ ...prev, deadlineDate: "" }))}
                  aria-label="Clear deadline date"
                >
                  <X aria-hidden />
                  Clear
                </button>
              )}
            </div>
            <span className="ad-hint">
              {formattedDeadline
                ? `Displayed as ${formattedDeadline}. The hero top line uses this deadline when set.`
                : "Optional closing date. When set, the hero top line shows “Apply by <date>”."}
            </span>
            <FieldError message={errors.deadlineDate} />
          </div>

          <div className="ad-field">
            <label className="ad-label" htmlFor={`cohort-${program.programKey}`}>
              Cohort start date / label
            </label>
            <input
              id={`cohort-${program.programKey}`}
              type="text"
              className="ad-input"
              value={draft.cohortLabel}
              maxLength={160}
              placeholder="January 2027"
              aria-invalid={Boolean(errors.cohortLabel)}
              onChange={(e) => setDraft((prev) => ({ ...prev, cohortLabel: e.target.value }))}
            />
            <span className="ad-hint">
              Used for the “Next cohort” at-a-glance card and as the hero badge fallback when no deadline is set.
            </span>
            <FieldError message={errors.cohortLabel} />
          </div>
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor={`hero-badge-${program.programKey}`}>
            Hero top line (badge)
          </label>
          <div className="ad-inline-input">
            <input
              id={`hero-badge-${program.programKey}`}
              type="text"
              className="ad-input"
              value={draft.heroBadge}
              maxLength={240}
              placeholder={autoBadge}
              aria-invalid={Boolean(errors.heroBadge)}
              onChange={(e) => setDraft((prev) => ({ ...prev, heroBadge: e.target.value }))}
            />
            {hasCustomBadge && (
              <button
                type="button"
                className="dc-btn ad-btn-quiet ad-btn-sm"
                onClick={() => setDraft((prev) => ({ ...prev, heroBadge: "" }))}
              >
                Use default
              </button>
            )}
          </div>
          <span className="ad-hint">
            Leave blank to auto-generate “{autoBadge}”, or enter custom copy for the pill above the hero headline.
          </span>
          <FieldError message={errors.heroBadge} />
        </div>

        <div className="ad-field">
          <label className="ad-label" htmlFor={`glance-${program.programKey}`}>
            At-a-glance line
          </label>
          <input
            id={`glance-${program.programKey}`}
            type="text"
            className="ad-input"
            value={draft.glanceText}
            maxLength={240}
            placeholder="Begins January 2027. Applications are now open!"
            aria-invalid={Boolean(errors.glanceText)}
            onChange={(e) => setDraft((prev) => ({ ...prev, glanceText: e.target.value }))}
          />
          <FieldError message={errors.glanceText} />
        </div>

        <div className="ad-grid-2">
          <div className="ad-field">
            <label className="ad-label" htmlFor={`cta-${program.programKey}`}>
              Primary button label
            </label>
            <input
              id={`cta-${program.programKey}`}
              type="text"
              className="ad-input"
              value={draft.primaryCtaLabel}
              maxLength={100}
              placeholder="Apply now"
              aria-invalid={Boolean(errors.primaryCtaLabel)}
              onChange={(e) => setDraft((prev) => ({ ...prev, primaryCtaLabel: e.target.value }))}
            />
            <FieldError message={errors.primaryCtaLabel} />
          </div>

          <div className="ad-field">
            <label className="ad-label" htmlFor={`apply-${program.programKey}`}>
              Apply / register URL
            </label>
            <input
              id={`apply-${program.programKey}`}
              type="text"
              className="ad-input"
              value={draft.applyUrl}
              maxLength={500}
              placeholder="#contact or https://forms.gle/…"
              aria-invalid={Boolean(errors.applyUrl)}
              onChange={(e) => setDraft((prev) => ({ ...prev, applyUrl: e.target.value }))}
            />
            <span className="ad-hint">
              Use <code>#contact</code> to scroll to the built-in contact form, or paste a Google Form URL.
            </span>
            <FieldError message={errors.applyUrl} />
          </div>
        </div>

        <div className="ad-card-foot">
          <button type="submit" className="dc-btn dc-btn-primary" disabled={saving}>
            <Check aria-hidden />
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </form>
  )
}
