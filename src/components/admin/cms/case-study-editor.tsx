import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { Check, ChevronRight, Copy, ExternalLink, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import { audiences, sectors } from "@/content/design/case-studies"
import type {
  ApproachStep,
  Audience,
  Bullet,
  CaseStudy,
  OutcomeCard,
  Sector,
  Testimonial,
} from "@/content/design/case-studies"
import { contact } from "@/content/homepage"
import { adminDeleteCaseStudy, adminSaveCaseStudy } from "@/server/cms/admin-api"
import type { CmsCaseStudy, CmsCaseStudyInput } from "@/server/cms/types"
import { ConfirmDelete } from "../confirm-delete"
import { ImageField } from "./image-field"
import {
  CmsToggle,
  FOCAL_PRESETS,
  FieldError,
  FormError,
  OUTCOME_TONE_OPTIONS,
  ReorderButtons,
  StatusNotice,
  arrayMove,
  slugifyText,
} from "./ui"

const SERVICE_PRESETS = [...contact.serviceOptions, "Kickstarter Program"]
const SECTOR_KEYS: ReadonlyArray<Sector> = ["edu", "health", "cp", "liv", "arts"]
const AUDIENCE_KEYS: ReadonlyArray<Audience> = ["np", "fund", "eco"]

function createEmptyCaseStudy(): CmsCaseStudyInput {
  return {
    slug: "",
    org: "",
    audience: "np",
    service: SERVICE_PRESETS[0],
    sectorTags: ["edu"],
    readTime: 4,
    headlineLead: "",
    headlineEm: "",
    intro: "",
    card: {
      title: "",
      summary: "",
      stat: { value: "", label: "" },
      cover: { kind: "photo", src: "", alt: "", position: "50% 50%" },
    },
    hero: { kind: "photo", src: "", alt: "", position: "50% 50%" },
    background: {
      aside: { kind: "panel", quote: "" },
      paragraphs: [""],
      points: [],
    },
    steps: [
      {
        title: "",
        body: "",
        image: { kind: "photo", src: "", alt: "", position: "50% 50%" },
      },
    ],
    outcomes: {
      lead: "",
      cards: [{ tone: "blue", title: "", items: [""] }],
    },
    reinforced: [""],
    testimonial: undefined,
    featuredOnHome: true,
    published: true,
    sortOrder: 0,
  }
}

function studyToDraft(study: CmsCaseStudy): CmsCaseStudyInput {
  return {
    id: study.id,
    slug: study.slug,
    org: study.org,
    audience: study.audience,
    service: study.service,
    sectorTags: [...study.sectorTags],
    readTime: study.readTime,
    headlineLead: study.headlineLead,
    headlineEm: study.headlineEm,
    intro: study.intro,
    card: {
      ...study.card,
      stat: { ...study.card.stat },
      cover: { ...study.card.cover },
    },
    hero: { ...study.hero },
    background: {
      aside: { ...study.background.aside },
      paragraphs: [...study.background.paragraphs],
      points: study.background.points.map((p) => ({ ...p })),
    },
    steps: study.steps.map((step) => ({
      ...step,
      image: { ...step.image },
    })),
    outcomes: {
      lead: study.outcomes.lead,
      cards: study.outcomes.cards.map((card) => ({ ...card, items: [...card.items] })),
    },
    reinforced: [...study.reinforced],
    testimonial: study.testimonial
      ? { ...study.testimonial, photo: { ...study.testimonial.photo } }
      : undefined,
    featuredOnHome: study.featuredOnHome,
    published: study.published,
    sortOrder: study.sortOrder,
  }
}

export function CaseStudyEditor({ initialStudy }: { initialStudy: CmsCaseStudy | null }) {
  const router = useRouter()
  const navNotice = useRouterState({ select: (s) => (s.location.state as { notice?: string }).notice })
  const isNew = initialStudy === null

  const [draft, setDraft] = useState<CmsCaseStudyInput>(() =>
    initialStudy ? studyToDraft(initialStudy) : createEmptyCaseStudy(),
  )
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [customService, setCustomService] = useState(
    () => !SERVICE_PRESETS.includes(initialStudy?.service ?? SERVICE_PRESETS[0]),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(navNotice ?? null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const errorCount = Object.keys(errors).filter((k) => k !== "_form").length

  function toggleSector(sector: Sector) {
    setDraft((prev) => {
      const exists = prev.sectorTags.includes(sector)
      const next = exists
        ? prev.sectorTags.filter((tag) => tag !== sector)
        : [...prev.sectorTags, sector]
      return { ...prev, sectorTags: next }
    })
  }

  function updateStep(index: number, updater: (step: ApproachStep) => ApproachStep) {
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((step, i) => (i === index ? updater(step) : step)),
    }))
  }

  function updateOutcomeCard(index: number, updater: (card: OutcomeCard) => OutcomeCard) {
    setDraft((prev) => ({
      ...prev,
      outcomes: {
        ...prev.outcomes,
        cards: prev.outcomes.cards.map((card, i) => (i === index ? updater(card) : card)),
      },
    }))
  }

  function updateTestimonial(updater: (t: Testimonial) => Testimonial) {
    setDraft((prev) => {
      if (!prev.testimonial) return prev
      return { ...prev, testimonial: updater(prev.testimonial) }
    })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setErrors({})
    setNotice(null)
    try {
      const result = await adminSaveCaseStudy({ data: draft })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      const saved = result.item
      setDraft(studyToDraft(saved))
      setSlugTouched(true)
      await router.invalidate()
      if (isNew) {
        await router.navigate({
          to: "/admin/cms/case-studies/$id",
          params: { id: String(saved.id) },
          state: { notice: `Created case study “${saved.org}”.` } as never,
        })
      } else {
        setNotice(`Saved “${saved.org}”.`)
      }
    } catch {
      setErrors({ _form: "Could not save case study. Check your connection and try again." })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!draft.id) return
    setDeleting(true)
    try {
      await adminDeleteCaseStudy({ data: { id: draft.id } })
      await router.invalidate()
      await router.navigate({
        to: "/admin/cms/case-studies",
        state: { notice: `Deleted case study “${draft.org}”.` } as never,
      })
    } catch {
      setDeleting(false)
      setConfirmingDelete(false)
      setErrors({ _form: "Could not delete case study." })
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <nav className="ad-crumbs" aria-label="Breadcrumb">
        <Link to="/admin/cms/case-studies">Case studies</Link>
        <ChevronRight aria-hidden />
        <span aria-current="page">{isNew ? "New case study" : draft.org || `#${draft.id}`}</span>
      </nav>

      <header className="ad-head">
        <div>
          <h1>{isNew ? "New case study" : draft.org || "Edit case study"}</h1>
          <p>
            {isNew
              ? "Build a structured partner story with approach steps, outcomes, and an optional quote."
              : `Editing /case-studies/${draft.slug}`}
          </p>
        </div>
        <div className="ad-actions">
          {!isNew && draft.published && draft.slug && (
            <a
              href={`/case-studies/${draft.slug}`}
              target="_blank"
              rel="noreferrer"
              className="dc-btn ad-btn-quiet"
            >
              <ExternalLink aria-hidden />
              View live
            </a>
          )}
          {!isNew && (
            <button
              type="button"
              className="dc-btn ad-btn-danger"
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 aria-hidden />
              Delete
            </button>
          )}
          <button type="submit" className="dc-btn dc-btn-primary" disabled={saving}>
            <Check aria-hidden />
            {saving ? "Saving…" : isNew ? "Create case study" : "Save changes"}
          </button>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError
        message={
          errors._form ||
          (errorCount > 0
            ? `Please fix the ${errorCount} highlighted ${errorCount === 1 ? "field" : "fields"} below before saving.`
            : undefined)
        }
      />

      <div className="ad-stack">
        {/* 1. Basics & visibility */}
        <section className="ad-card" aria-labelledby="cs-basics">
          <div className="ad-card-head">
            <h2 id="cs-basics">1. Basics &amp; visibility</h2>
          </div>
          <div className="ad-form-fields">
            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-org">
                  Organisation name
                </label>
                <input
                  id="cs-org"
                  type="text"
                  className="ad-input"
                  value={draft.org}
                  maxLength={160}
                  placeholder="e.g. Peepul"
                  aria-invalid={Boolean(errors.org)}
                  onChange={(e) => {
                    const org = e.target.value
                    setDraft((prev) => ({
                      ...prev,
                      org,
                      slug: slugTouched ? prev.slug : slugifyText(org),
                    }))
                  }}
                />
                <FieldError message={errors.org} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-slug">
                  URL slug
                </label>
                <input
                  id="cs-slug"
                  type="text"
                  className="ad-input"
                  value={draft.slug}
                  maxLength={120}
                  placeholder="peepul"
                  aria-invalid={Boolean(errors.slug)}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setDraft((prev) => ({ ...prev, slug: e.target.value }))
                  }}
                />
                <span className="ad-hint">Lives at /case-studies/{draft.slug || "your-slug"}</span>
                <FieldError message={errors.slug} />
              </div>
            </div>

            <div className="ad-grid-3">
              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-audience">
                  Audience
                </label>
                <select
                  id="cs-audience"
                  className="ad-select"
                  value={draft.audience}
                  aria-invalid={Boolean(errors.audience)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, audience: e.target.value as Audience }))}
                >
                  {AUDIENCE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {audiences[key].tag}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.audience} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-service">
                  Service
                </label>
                <select
                  id="cs-service"
                  className="ad-select"
                  value={customService ? "__custom__" : draft.service}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setCustomService(true)
                    } else {
                      setCustomService(false)
                      setDraft((prev) => ({ ...prev, service: e.target.value }))
                    }
                  }}
                >
                  {SERVICE_PRESETS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                  <option value="__custom__">Custom service label…</option>
                </select>
                {customService && (
                  <input
                    type="text"
                    className="ad-input"
                    value={draft.service}
                    maxLength={160}
                    placeholder="Enter custom service label"
                    aria-label="Custom service label"
                    aria-invalid={Boolean(errors.service)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, service: e.target.value }))}
                  />
                )}
                <FieldError message={errors.service} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-read-time">
                  Read time (minutes)
                </label>
                <input
                  id="cs-read-time"
                  type="number"
                  min={1}
                  max={60}
                  className="ad-input"
                  value={draft.readTime}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, readTime: Math.max(1, Number(e.target.value) || 1) }))
                  }
                />
              </div>
            </div>

            <div className="ad-field">
              <span className="ad-label">Sector tags</span>
              <div className="ad-pill-row">
                {SECTOR_KEYS.map((sector) => {
                  const active = draft.sectorTags.includes(sector)
                  return (
                    <button
                      key={sector}
                      type="button"
                      className="ad-pill-btn ad-tone-pill"
                      data-tone={sectors[sector].tone}
                      data-active={active ? "true" : undefined}
                      onClick={() => toggleSector(sector)}
                    >
                      {sectors[sector].label}
                    </button>
                  )
                })}
              </div>
              <FieldError message={errors.sectorTags} />
            </div>

            <div className="ad-grid-2">
              <CmsToggle
                id="cs-published"
                checked={draft.published}
                onChange={(published) => setDraft((prev) => ({ ...prev, published }))}
                label="Published"
                hint="Visible on /case-studies and accessible by URL."
              />
              <CmsToggle
                id="cs-featured"
                checked={draft.featuredOnHome}
                onChange={(featuredOnHome) => setDraft((prev) => ({ ...prev, featuredOnHome }))}
                label="Featured on homepage"
                hint="Include in the homepage case studies showcase."
              />
            </div>
          </div>
        </section>

        {/* 2. Headline & card */}
        <section className="ad-card" aria-labelledby="cs-headline">
          <div className="ad-card-head">
            <h2 id="cs-headline">2. Headline, listing card &amp; hero</h2>
          </div>
          <div className="ad-form-fields">
            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-hl-lead">
                  Headline lead
                </label>
                <input
                  id="cs-hl-lead"
                  type="text"
                  className="ad-input"
                  value={draft.headlineLead}
                  maxLength={300}
                  placeholder="How a shared MEL framework helped Peepul"
                  aria-invalid={Boolean(errors.headlineLead)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, headlineLead: e.target.value }))}
                />
                <FieldError message={errors.headlineLead} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-hl-em">
                  Headline italic ending
                </label>
                <input
                  id="cs-hl-em"
                  type="text"
                  className="ad-input"
                  value={draft.headlineEm}
                  maxLength={200}
                  placeholder="assess organisation-wide impact"
                  aria-invalid={Boolean(errors.headlineEm)}
                  onChange={(e) => setDraft((prev) => ({ ...prev, headlineEm: e.target.value }))}
                />
                <FieldError message={errors.headlineEm} />
              </div>
            </div>

            <div className="ad-field">
              <label className="ad-label" htmlFor="cs-intro">
                Intro paragraph
              </label>
              <textarea
                id="cs-intro"
                className="ad-textarea ad-textarea-sm"
                rows={3}
                value={draft.intro}
                maxLength={2500}
                aria-invalid={Boolean(errors.intro)}
                onChange={(e) => setDraft((prev) => ({ ...prev, intro: e.target.value }))}
              />
              <FieldError message={errors.intro} />
            </div>

            <hr className="ad-hr" />

            <div className="ad-field">
              <label className="ad-label" htmlFor="cs-card-title">
                Listing card title
              </label>
              <input
                id="cs-card-title"
                type="text"
                className="ad-input"
                value={draft.card.title}
                maxLength={200}
                aria-invalid={Boolean(errors["card.title"])}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, card: { ...prev.card, title: e.target.value } }))
                }
              />
              <FieldError message={errors["card.title"]} />
            </div>

            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-card-summary">
                  Listing card summary
                </label>
                <textarea
                  id="cs-card-summary"
                  className="ad-textarea ad-textarea-sm"
                  rows={3}
                  value={draft.card.summary}
                  maxLength={600}
                  aria-invalid={Boolean(errors["card.summary"])}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, card: { ...prev.card, summary: e.target.value } }))
                  }
                />
                <FieldError message={errors["card.summary"]} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-card-mobile">
                  Mobile summary (optional)
                </label>
                <textarea
                  id="cs-card-mobile"
                  className="ad-textarea ad-textarea-sm"
                  rows={3}
                  value={draft.card.mobileSummary ?? ""}
                  maxLength={400}
                  placeholder="Optional shorter summary for phones"
                  aria-invalid={Boolean(errors["card.mobileSummary"])}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      card: {
                        ...prev.card,
                        mobileSummary: e.target.value || undefined,
                      },
                    }))
                  }
                />
                <FieldError message={errors["card.mobileSummary"]} />
              </div>
            </div>

            <div className="ad-grid-2">
              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-stat-val">
                  Highlight stat value
                </label>
                <input
                  id="cs-stat-val"
                  type="text"
                  className="ad-input"
                  value={draft.card.stat.value}
                  maxLength={40}
                  placeholder="e.g. 19 or 50%"
                  aria-invalid={Boolean(errors["card.stat.value"])}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      card: { ...prev.card, stat: { ...prev.card.stat, value: e.target.value } },
                    }))
                  }
                />
                <FieldError message={errors["card.stat.value"]} />
              </div>

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-stat-label">
                  Highlight stat label
                </label>
                <input
                  id="cs-stat-label"
                  type="text"
                  className="ad-input"
                  value={draft.card.stat.label}
                  maxLength={200}
                  placeholder="e.g. organisation-level indicators agreed across 8 programmes"
                  aria-invalid={Boolean(errors["card.stat.label"])}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      card: { ...prev.card, stat: { ...prev.card.stat, label: e.target.value } },
                    }))
                  }
                />
                <FieldError message={errors["card.stat.label"]} />
              </div>
            </div>

            <CoverOrHeroEditor
              label="Listing card cover"
              value={draft.card.cover}
              errorPrefix="card.cover"
              errors={errors}
              onChange={(cover) => setDraft((prev) => ({ ...prev, card: { ...prev.card, cover } }))}
            />

            <div className="ad-subpanel">
              <div className="ad-rich-head">
                <span className="ad-label">Case study hero banner</span>
                <button
                  type="button"
                  className="ad-rich-btn"
                  onClick={() => setDraft((prev) => ({ ...prev, hero: { ...prev.card.cover } }))}
                >
                  <Copy aria-hidden />
                  <span>Same as card cover</span>
                </button>
              </div>
              <CoverOrHeroEditor
                label=""
                value={draft.hero}
                errorPrefix="hero"
                errors={errors}
                onChange={(hero) => setDraft((prev) => ({ ...prev, hero }))}
              />
            </div>
          </div>
        </section>

        {/* 3. Background */}
        <section className="ad-card" aria-labelledby="cs-background">
          <div className="ad-card-head">
            <h2 id="cs-background">3. Background &amp; challenge</h2>
          </div>
          <div className="ad-form-fields">
            <div className="ad-subpanel">
              <div className="ad-rich-head">
                <span className="ad-label">Background aside card</span>
                <div className="ad-pill-row">
                  <button
                    type="button"
                    className="ad-pill-btn"
                    data-active={draft.background.aside.kind === "photo" ? "true" : undefined}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          aside:
                            prev.background.aside.kind === "photo"
                              ? prev.background.aside
                              : {
                                  kind: "photo",
                                  src: "",
                                  alt: "",
                                  position: "50% 50%",
                                  quote: prev.background.aside.quote,
                                },
                        },
                      }))
                    }
                  >
                    Photo + quote
                  </button>
                  <button
                    type="button"
                    className="ad-pill-btn"
                    data-active={draft.background.aside.kind === "panel" ? "true" : undefined}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          aside: { kind: "panel", quote: prev.background.aside.quote },
                        },
                      }))
                    }
                  >
                    Navy quote panel
                  </button>
                </div>
              </div>

              {draft.background.aside.kind === "photo" && (
                <div className="ad-form-stack">
                  <ImageField
                    label="Aside photo"
                    value={draft.background.aside.src}
                    onChange={(src) =>
                      setDraft((prev) =>
                        prev.background.aside.kind === "photo"
                          ? { ...prev, background: { ...prev.background, aside: { ...prev.background.aside, src } } }
                          : prev,
                      )
                    }
                    error={errors["background.aside.src"]}
                    required
                    aspect="landscape"
                    objectPosition={draft.background.aside.position ?? "50% 50%"}
                  />
                  <div className="ad-grid-2">
                    <div className="ad-field">
                      <label className="ad-label" htmlFor="cs-aside-alt">
                        Aside photo alt text
                      </label>
                      <input
                        id="cs-aside-alt"
                        type="text"
                        className="ad-input"
                        value={draft.background.aside.alt}
                        aria-invalid={Boolean(errors["background.aside.alt"])}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev.background.aside.kind === "photo"
                              ? {
                                  ...prev,
                                  background: {
                                    ...prev.background,
                                    aside: { ...prev.background.aside, alt: e.target.value },
                                  },
                                }
                              : prev,
                          )
                        }
                      />
                      <FieldError message={errors["background.aside.alt"]} />
                    </div>
                    <div className="ad-field">
                      <label className="ad-label" htmlFor="cs-aside-pos">
                        Photo focal point
                      </label>
                      <input
                        id="cs-aside-pos"
                        type="text"
                        className="ad-input"
                        value={draft.background.aside.position ?? "50% 50%"}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev.background.aside.kind === "photo"
                              ? {
                                  ...prev,
                                  background: {
                                    ...prev.background,
                                    aside: { ...prev.background.aside, position: e.target.value },
                                  },
                                }
                              : prev,
                          )
                        }
                      />
                      <FieldError message={errors["background.aside.position"]} />
                    </div>
                  </div>
                  <CmsToggle
                    id="cs-aside-darker"
                    checked={Boolean(draft.background.aside.darker)}
                    onChange={(darker) =>
                      setDraft((prev) =>
                        prev.background.aside.kind === "photo"
                          ? {
                              ...prev,
                              background: {
                                ...prev.background,
                                aside: { ...prev.background.aside, darker: darker || undefined },
                              },
                            }
                          : prev,
                      )
                    }
                    label="Darker overlay scrim"
                    hint="Improves quote legibility over bright photographs."
                  />
                </div>
              )}

              <div className="ad-field">
                <label className="ad-label" htmlFor="cs-aside-quote">
                  Pull quote
                </label>
                <textarea
                  id="cs-aside-quote"
                  className="ad-textarea ad-textarea-sm"
                  rows={2}
                  value={draft.background.aside.quote}
                  maxLength={600}
                  aria-invalid={Boolean(errors["background.aside.quote"])}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        aside: { ...prev.background.aside, quote: e.target.value },
                      },
                    }))
                  }
                />
                <FieldError message={errors["background.aside.quote"]} />
              </div>
            </div>

            <div className="ad-repeater">
              <div className="ad-repeater-head">
                <span className="ad-label">Background paragraphs</span>
                <button
                  type="button"
                  className="dc-btn ad-btn-quiet ad-btn-sm"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        paragraphs: [...prev.background.paragraphs, ""],
                      },
                    }))
                  }
                >
                  <Plus aria-hidden />
                  Add paragraph
                </button>
              </div>
              <FieldError message={errors["background.paragraphs"]} />
              {draft.background.paragraphs.map((paragraph, index) => (
                <div key={index} className="ad-repeater-row">
                  <ReorderButtons
                    index={index}
                    total={draft.background.paragraphs.length}
                    label="paragraph"
                    onMoveUp={() =>
                      setDraft((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          paragraphs: arrayMove(prev.background.paragraphs, index, index - 1),
                        },
                      }))
                    }
                    onMoveDown={() =>
                      setDraft((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          paragraphs: arrayMove(prev.background.paragraphs, index, index + 1),
                        },
                      }))
                    }
                  />
                  <textarea
                    className="ad-textarea ad-textarea-sm"
                    rows={3}
                    value={paragraph}
                    aria-label={`Background paragraph ${index + 1}`}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          paragraphs: prev.background.paragraphs.map((p, i) =>
                            i === index ? e.target.value : p,
                          ),
                        },
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="ad-icon-btn ad-icon-danger"
                    aria-label="Remove paragraph"
                    disabled={draft.background.paragraphs.length <= 1}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          paragraphs: prev.background.paragraphs.filter((_, i) => i !== index),
                        },
                      }))
                    }
                  >
                    <Trash2 aria-hidden />
                  </button>
                </div>
              ))}
            </div>

            <div className="ad-repeater">
              <div className="ad-repeater-head">
                <span className="ad-label">Challenge bullets (optional)</span>
                <button
                  type="button"
                  className="dc-btn ad-btn-quiet ad-btn-sm"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        points: [...prev.background.points, { lead: "", text: "" }],
                      },
                    }))
                  }
                >
                  <Plus aria-hidden />
                  Add bullet
                </button>
              </div>
              {draft.background.points.map((point: Bullet, index) => (
                <div key={index} className="ad-repeater-card">
                  <div className="ad-repeater-card-head">
                    <span className="ad-label">Bullet #{index + 1}</span>
                    <div className="ad-actions">
                      <ReorderButtons
                        index={index}
                        total={draft.background.points.length}
                        label="bullet"
                        onMoveUp={() =>
                          setDraft((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              points: arrayMove(prev.background.points, index, index - 1),
                            },
                          }))
                        }
                        onMoveDown={() =>
                          setDraft((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              points: arrayMove(prev.background.points, index, index + 1),
                            },
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="ad-icon-btn ad-icon-danger"
                        aria-label="Remove bullet"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              points: prev.background.points.filter((_, i) => i !== index),
                            },
                          }))
                        }
                      >
                        <Trash2 aria-hidden />
                      </button>
                    </div>
                  </div>
                  <div className="ad-grid-2">
                    <div className="ad-field">
                      <label className="ad-label">Bold lead-in (optional)</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={point.lead ?? ""}
                        placeholder="e.g. Fragmented trackers"
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              points: prev.background.points.map((entry, i) =>
                                i === index ? { ...entry, lead: e.target.value || undefined } : entry,
                              ),
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="ad-field">
                      <label className="ad-label">Bullet text</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={point.text}
                        aria-invalid={Boolean(errors[`background.points.${index}.text`])}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              points: prev.background.points.map((entry, i) =>
                                i === index ? { ...entry, text: e.target.value } : entry,
                              ),
                            },
                          }))
                        }
                      />
                      <FieldError message={errors[`background.points.${index}.text`]} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Approach steps */}
        <section className="ad-card" aria-labelledby="cs-steps">
          <div className="ad-card-head">
            <h2 id="cs-steps">4. Our approach steps</h2>
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  steps: [
                    ...prev.steps,
                    {
                      title: "",
                      body: "",
                      image: { kind: "photo", src: "", alt: "", position: "50% 50%" },
                    },
                  ],
                }))
              }
            >
              <Plus aria-hidden />
              Add step
            </button>
          </div>
          <div className="ad-form-fields">
            <FieldError message={errors.steps} />
            {draft.steps.map((step, index) => (
              <div key={index} className="ad-repeater-card">
                <div className="ad-repeater-card-head">
                  <strong>Step {index + 1}</strong>
                  <div className="ad-actions">
                    <ReorderButtons
                      index={index}
                      total={draft.steps.length}
                      label={`step ${index + 1}`}
                      onMoveUp={() =>
                        setDraft((prev) => ({ ...prev, steps: arrayMove(prev.steps, index, index - 1) }))
                      }
                      onMoveDown={() =>
                        setDraft((prev) => ({ ...prev, steps: arrayMove(prev.steps, index, index + 1) }))
                      }
                    />
                    <button
                      type="button"
                      className="ad-icon-btn ad-icon-danger"
                      aria-label={`Remove step ${index + 1}`}
                      disabled={draft.steps.length <= 1}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          steps: prev.steps.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </div>
                </div>

                <div className="ad-field">
                  <label className="ad-label">Step title</label>
                  <input
                    type="text"
                    className="ad-input"
                    value={step.title}
                    maxLength={200}
                    aria-invalid={Boolean(errors[`steps.${index}.title`])}
                    onChange={(e) => updateStep(index, (s) => ({ ...s, title: e.target.value }))}
                  />
                  <FieldError message={errors[`steps.${index}.title`]} />
                </div>

                <div className="ad-field">
                  <label className="ad-label">Step description</label>
                  <textarea
                    className="ad-textarea ad-textarea-sm"
                    rows={3}
                    value={step.body}
                    maxLength={2500}
                    aria-invalid={Boolean(errors[`steps.${index}.body`])}
                    onChange={(e) => updateStep(index, (s) => ({ ...s, body: e.target.value }))}
                  />
                  <FieldError message={errors[`steps.${index}.body`]} />
                </div>

                <div className="ad-subpanel">
                  <div className="ad-rich-head">
                    <span className="ad-label">Step media</span>
                    <div className="ad-pill-row">
                      <button
                        type="button"
                        className="ad-pill-btn"
                        data-active={step.image.kind === "photo" ? "true" : undefined}
                        onClick={() =>
                          updateStep(index, (s) =>
                            s.image.kind === "photo"
                              ? s
                              : { ...s, image: { kind: "photo", src: "", alt: "", position: "50% 50%" } },
                          )
                        }
                      >
                        Photo
                      </button>
                      <button
                        type="button"
                        className="ad-pill-btn"
                        data-active={step.image.kind === "placeholder" ? "true" : undefined}
                        onClick={() =>
                          updateStep(index, (s) =>
                            s.image.kind === "placeholder"
                              ? s
                              : { ...s, image: { kind: "placeholder", label: "Photo to come" } },
                          )
                        }
                      >
                        Text-only placeholder
                      </button>
                    </div>
                  </div>

                  {step.image.kind === "photo" ? (
                    <div className="ad-form-stack">
                      <ImageField
                        label="Step photo"
                        value={step.image.src}
                        onChange={(src) =>
                          updateStep(index, (s) =>
                            s.image.kind === "photo" ? { ...s, image: { ...s.image, src } } : s,
                          )
                        }
                        error={errors[`steps.${index}.image.src`]}
                        required
                        aspect="landscape"
                        objectPosition={step.image.position ?? "50% 50%"}
                      />
                      <div className="ad-grid-2">
                        <div className="ad-field">
                          <label className="ad-label">Alt text</label>
                          <input
                            type="text"
                            className="ad-input"
                            value={step.image.alt}
                            aria-invalid={Boolean(errors[`steps.${index}.image.alt`])}
                            onChange={(e) =>
                              updateStep(index, (s) =>
                                s.image.kind === "photo"
                                  ? { ...s, image: { ...s.image, alt: e.target.value } }
                                  : s,
                              )
                            }
                          />
                          <FieldError message={errors[`steps.${index}.image.alt`]} />
                        </div>
                        <div className="ad-field">
                          <label className="ad-label">Focal point</label>
                          <input
                            type="text"
                            className="ad-input"
                            value={step.image.position ?? "50% 50%"}
                            onChange={(e) =>
                              updateStep(index, (s) =>
                                s.image.kind === "photo"
                                  ? { ...s, image: { ...s.image, position: e.target.value } }
                                  : s,
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="ad-field">
                      <label className="ad-label">Placeholder note</label>
                      <input
                        type="text"
                        className="ad-input"
                        value={step.image.label}
                        aria-invalid={Boolean(errors[`steps.${index}.image.label`])}
                        onChange={(e) =>
                          updateStep(index, (s) => ({
                            ...s,
                            image: { kind: "placeholder", label: e.target.value },
                          }))
                        }
                      />
                      <FieldError message={errors[`steps.${index}.image.label`]} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Outcomes */}
        <section className="ad-card" aria-labelledby="cs-outcomes">
          <div className="ad-card-head">
            <h2 id="cs-outcomes">5. Outcomes</h2>
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  outcomes: {
                    ...prev.outcomes,
                    cards: [...prev.outcomes.cards, { tone: "blue", title: "", items: [""] }],
                  },
                }))
              }
            >
              <Plus aria-hidden />
              Add outcome card
            </button>
          </div>
          <div className="ad-form-fields">
            <div className="ad-field">
              <label className="ad-label" htmlFor="cs-outcomes-lead">
                Outcomes lead-in
              </label>
              <input
                id="cs-outcomes-lead"
                type="text"
                className="ad-input"
                value={draft.outcomes.lead}
                maxLength={300}
                placeholder="What changed once the new system was live"
                aria-invalid={Boolean(errors["outcomes.lead"])}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    outcomes: { ...prev.outcomes, lead: e.target.value },
                  }))
                }
              />
              <FieldError message={errors["outcomes.lead"]} />
            </div>

            <FieldError message={errors["outcomes.cards"]} />

            {draft.outcomes.cards.map((card, index) => (
              <div key={index} className="ad-repeater-card">
                <div className="ad-repeater-card-head">
                  <strong>Outcome card {index + 1}</strong>
                  <div className="ad-actions">
                    <ReorderButtons
                      index={index}
                      total={draft.outcomes.cards.length}
                      label={`outcome card ${index + 1}`}
                      onMoveUp={() =>
                        setDraft((prev) => ({
                          ...prev,
                          outcomes: {
                            ...prev.outcomes,
                            cards: arrayMove(prev.outcomes.cards, index, index - 1),
                          },
                        }))
                      }
                      onMoveDown={() =>
                        setDraft((prev) => ({
                          ...prev,
                          outcomes: {
                            ...prev.outcomes,
                            cards: arrayMove(prev.outcomes.cards, index, index + 1),
                          },
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="ad-icon-btn ad-icon-danger"
                      aria-label={`Remove outcome card ${index + 1}`}
                      disabled={draft.outcomes.cards.length <= 1}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          outcomes: {
                            ...prev.outcomes,
                            cards: prev.outcomes.cards.filter((_, i) => i !== index),
                          },
                        }))
                      }
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </div>
                </div>

                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label">Card title</label>
                    <input
                      type="text"
                      className="ad-input"
                      value={card.title}
                      maxLength={200}
                      aria-invalid={Boolean(errors[`outcomes.cards.${index}.title`])}
                      onChange={(e) => updateOutcomeCard(index, (c) => ({ ...c, title: e.target.value }))}
                    />
                    <FieldError message={errors[`outcomes.cards.${index}.title`]} />
                  </div>

                  <div className="ad-field">
                    <span className="ad-label">Card colour</span>
                    <div className="ad-pill-row">
                      {OUTCOME_TONE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="ad-pill-btn ad-tone-pill"
                          data-tone={opt.value}
                          data-active={card.tone === opt.value ? "true" : undefined}
                          onClick={() => updateOutcomeCard(index, (c) => ({ ...c, tone: opt.value }))}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="ad-repeater">
                  <div className="ad-repeater-head">
                    <span className="ad-label">Bullets</span>
                    <button
                      type="button"
                      className="dc-btn ad-btn-quiet ad-btn-sm"
                      onClick={() => updateOutcomeCard(index, (c) => ({ ...c, items: [...c.items, ""] }))}
                    >
                      <Plus aria-hidden />
                      Add bullet
                    </button>
                  </div>
                  <FieldError message={errors[`outcomes.cards.${index}.items`]} />
                  {card.items.map((item, bulletIdx) => (
                    <div key={bulletIdx} className="ad-repeater-row">
                      <input
                        type="text"
                        className="ad-input"
                        value={item}
                        aria-label={`Outcome ${index + 1} bullet ${bulletIdx + 1}`}
                        onChange={(e) =>
                          updateOutcomeCard(index, (c) => ({
                            ...c,
                            items: c.items.map((entry, bi) => (bi === bulletIdx ? e.target.value : entry)),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="ad-icon-btn ad-icon-danger"
                        aria-label="Remove bullet"
                        disabled={card.items.length <= 1}
                        onClick={() =>
                          updateOutcomeCard(index, (c) => ({
                            ...c,
                            items: c.items.filter((_, bi) => bi !== bulletIdx),
                          }))
                        }
                      >
                        <Trash2 aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. What this reinforced */}
        <section className="ad-card" aria-labelledby="cs-reinforced">
          <div className="ad-card-head">
            <h2 id="cs-reinforced">6. What this reinforced</h2>
            <button
              type="button"
              className="dc-btn ad-btn-quiet ad-btn-sm"
              onClick={() => setDraft((prev) => ({ ...prev, reinforced: [...prev.reinforced, ""] }))}
            >
              <Plus aria-hidden />
              Add takeaway
            </button>
          </div>
          <div className="ad-form-fields">
            <FieldError message={errors.reinforced} />
            {draft.reinforced.map((text, index) => (
              <div key={index} className="ad-repeater-row">
                <ReorderButtons
                  index={index}
                  total={draft.reinforced.length}
                  label="takeaway"
                  onMoveUp={() =>
                    setDraft((prev) => ({ ...prev, reinforced: arrayMove(prev.reinforced, index, index - 1) }))
                  }
                  onMoveDown={() =>
                    setDraft((prev) => ({ ...prev, reinforced: arrayMove(prev.reinforced, index, index + 1) }))
                  }
                />
                <textarea
                  className="ad-textarea ad-textarea-sm"
                  rows={3}
                  value={text}
                  aria-label={`Takeaway paragraph ${index + 1}`}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      reinforced: prev.reinforced.map((entry, i) => (i === index ? e.target.value : entry)),
                    }))
                  }
                />
                <button
                  type="button"
                  className="ad-icon-btn ad-icon-danger"
                  aria-label="Remove takeaway"
                  disabled={draft.reinforced.length <= 1}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      reinforced: prev.reinforced.filter((_, i) => i !== index),
                    }))
                  }
                >
                  <Trash2 aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Testimonial */}
        <section className="ad-card" aria-labelledby="cs-testimonial">
          <div className="ad-card-head">
            <h2 id="cs-testimonial">7. Client testimonial (optional)</h2>
          </div>
          <div className="ad-form-fields">
            <CmsToggle
              id="cs-has-testimonial"
              checked={Boolean(draft.testimonial)}
              onChange={(enabled) =>
                setDraft((prev) => ({
                  ...prev,
                  testimonial: enabled
                    ? prev.testimonial ?? {
                        quote: "",
                        name: "",
                        role: "",
                        photo: { src: "", alt: "", position: "50% 30%" },
                        size: 26,
                      }
                    : undefined,
                }))
              }
              label="Include client testimonial"
              hint="Displays a partner quote alongside their portrait near the bottom of the case study."
            />

            {draft.testimonial && (
              <div className="ad-form-stack">
                <div className="ad-field">
                  <label className="ad-label" htmlFor="cs-test-quote">
                    Quote
                  </label>
                  <textarea
                    id="cs-test-quote"
                    className="ad-textarea ad-textarea-sm"
                    rows={3}
                    value={draft.testimonial.quote}
                    maxLength={1500}
                    aria-invalid={Boolean(errors["testimonial.quote"])}
                    onChange={(e) => updateTestimonial((t) => ({ ...t, quote: e.target.value }))}
                  />
                  <FieldError message={errors["testimonial.quote"]} />
                </div>

                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="cs-test-name">
                      Person’s name
                    </label>
                    <input
                      id="cs-test-name"
                      type="text"
                      className="ad-input"
                      value={draft.testimonial.name}
                      maxLength={120}
                      aria-invalid={Boolean(errors["testimonial.name"])}
                      onChange={(e) => updateTestimonial((t) => ({ ...t, name: e.target.value }))}
                    />
                    <FieldError message={errors["testimonial.name"]} />
                  </div>

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="cs-test-role">
                      Role &amp; organisation
                    </label>
                    <input
                      id="cs-test-role"
                      type="text"
                      className="ad-input"
                      value={draft.testimonial.role}
                      maxLength={160}
                      aria-invalid={Boolean(errors["testimonial.role"])}
                      onChange={(e) => updateTestimonial((t) => ({ ...t, role: e.target.value }))}
                    />
                    <FieldError message={errors["testimonial.role"]} />
                  </div>
                </div>

                <ImageField
                  label="Testimonial portrait"
                  value={draft.testimonial.photo.src}
                  onChange={(src) => updateTestimonial((t) => ({ ...t, photo: { ...t.photo, src } }))}
                  error={errors["testimonial.photo.src"]}
                  required
                  aspect="portrait"
                  objectPosition={draft.testimonial.photo.position ?? "50% 30%"}
                />

                <div className="ad-grid-2">
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="cs-test-alt">
                      Portrait alt text
                    </label>
                    <input
                      id="cs-test-alt"
                      type="text"
                      className="ad-input"
                      value={draft.testimonial.photo.alt}
                      aria-invalid={Boolean(errors["testimonial.photo.alt"])}
                      onChange={(e) =>
                        updateTestimonial((t) => ({ ...t, photo: { ...t.photo, alt: e.target.value } }))
                      }
                    />
                    <FieldError message={errors["testimonial.photo.alt"]} />
                  </div>

                  <div className="ad-field">
                    <label className="ad-label" htmlFor="cs-test-pos">
                      Portrait focal point
                    </label>
                    <input
                      id="cs-test-pos"
                      type="text"
                      className="ad-input"
                      value={draft.testimonial.photo.position ?? "50% 30%"}
                      onChange={(e) =>
                        updateTestimonial((t) => ({
                          ...t,
                          photo: { ...t.photo, position: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="ad-grid-2">
                  <div className="ad-field">
                    <span className="ad-label">Quote text size</span>
                    <div className="ad-pill-row">
                      <button
                        type="button"
                        className="ad-pill-btn"
                        data-active={draft.testimonial.size === 26 ? "true" : undefined}
                        onClick={() => updateTestimonial((t) => ({ ...t, size: 26 }))}
                      >
                        Standard (26px)
                      </button>
                      <button
                        type="button"
                        className="ad-pill-btn"
                        data-active={draft.testimonial.size === 23 ? "true" : undefined}
                        onClick={() => updateTestimonial((t) => ({ ...t, size: 23 }))}
                      >
                        Compact (23px, longer quotes)
                      </button>
                    </div>
                  </div>

                  <CmsToggle
                    id="cs-test-wide"
                    checked={Boolean(draft.testimonial.wide)}
                    onChange={(wide) => updateTestimonial((t) => ({ ...t, wide: wide || undefined }))}
                    label="Wide photo column"
                    hint="Use for landscape group photos instead of vertical portraits."
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="ad-sticky-bar">
          <Link to="/admin/cms/case-studies" className="dc-btn ad-btn-quiet">
            Back to list
          </Link>
          <button type="submit" className="dc-btn dc-btn-primary" disabled={saving}>
            <Check aria-hidden />
            {saving ? "Saving…" : isNew ? "Create case study" : "Save changes"}
          </button>
        </div>
      </div>

      <ConfirmDelete
        open={confirmingDelete}
        onOpenChange={(open) => !deleting && setConfirmingDelete(open)}
        noun="case study"
        name={draft.org || "this case study"}
        busy={deleting}
        onConfirm={remove}
      />
    </form>
  )
}

function CoverOrHeroEditor({
  label,
  value,
  errorPrefix,
  errors,
  onChange,
}: {
  label: string
  value: CaseStudy["hero"]
  errorPrefix: string
  errors: Record<string, string>
  onChange: (next: CaseStudy["hero"]) => void
}) {
  return (
    <div className="ad-form-stack">
      <div className="ad-rich-head">
        {label ? <span className="ad-label">{label}</span> : <span />}
        <div className="ad-pill-row">
          <button
            type="button"
            className="ad-pill-btn"
            data-active={value.kind === "photo" ? "true" : undefined}
            onClick={() =>
              value.kind === "photo"
                ? null
                : onChange({ kind: "photo", src: "", alt: "", position: "50% 50%" })
            }
          >
            Photo
          </button>
          <button
            type="button"
            className="ad-pill-btn"
            data-active={value.kind === "stat" ? "true" : undefined}
            onClick={() => onChange({ kind: "stat" })}
          >
            Stat card
          </button>
        </div>
      </div>

      {value.kind === "photo" ? (
        <div className="ad-form-stack">
          <ImageField
            label="Photo"
            value={value.src}
            onChange={(src) => onChange({ ...value, src })}
            error={errors[`${errorPrefix}.src`]}
            required
            aspect="landscape"
            objectPosition={value.position ?? "50% 50%"}
          />
          <div className="ad-grid-2">
            <div className="ad-field">
              <label className="ad-label">Photo alt text</label>
              <input
                type="text"
                className="ad-input"
                value={value.alt}
                aria-invalid={Boolean(errors[`${errorPrefix}.alt`])}
                onChange={(e) => onChange({ ...value, alt: e.target.value })}
              />
              <FieldError message={errors[`${errorPrefix}.alt`]} />
            </div>
            <div className="ad-field">
              <label className="ad-label">Focal point</label>
              <div className="ad-pill-row">
                {FOCAL_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className="ad-pill-btn"
                    data-active={(value.position ?? "50% 50%") === preset.value ? "true" : undefined}
                    onClick={() => onChange({ ...value, position: preset.value })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="ad-input"
                value={value.position ?? "50% 50%"}
                onChange={(e) => onChange({ ...value, position: e.target.value })}
              />
              <FieldError message={errors[`${errorPrefix}.position`]} />
            </div>
          </div>
        </div>
      ) : (
        <p className="ad-hint" style={{ margin: 0 }}>
          Displays the highlight stat ({`card.stat`}) on a branded card instead of a photograph.
        </p>
      )}
    </div>
  )
}
