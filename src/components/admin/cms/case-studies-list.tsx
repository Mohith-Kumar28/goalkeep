import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import { BookOpen, ExternalLink, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { useState } from "react"
import { statPlainSummary } from "@/components/design/case-studies/study-card"
import { audiences, sectorInfo } from "@/content/design/case-studies"
import { adminDeleteCaseStudy, adminReorderCaseStudies } from "@/server/cms/admin-api"
import type { CmsCaseStudy } from "@/server/cms/types"
import "@/styles/admin-cms-extra.css"
import { ConfirmDelete } from "../confirm-delete"
import { FormError, DragHandle, StatusNotice, arrayMove, useDragReorder } from "./ui"

export function CaseStudiesList({ initialStudies }: { initialStudies: Array<CmsCaseStudy> }) {
  const router = useRouter()
  const navNotice = useRouterState({ select: (s) => (s.location.state as { notice?: string }).notice })
  const [studies, setStudies] = useState<Array<CmsCaseStudy>>(initialStudies)
  const [notice, setNotice] = useState<string | null>(navNotice ?? null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const [deletingStudy, setDeletingStudy] = useState<CmsCaseStudy | null>(null)
  const [deleting, setDeleting] = useState(false)

  const drag = useDragReorder((from, to) => void moveStudy(from, to))

  async function moveStudy(from: number, to: number) {
    if (reordering) return
    const prev = studies
    const next = arrayMove(studies, from, to).map((item, idx) => ({ ...item, sortOrder: idx }))
    setStudies(next)
    setReordering(true)
    setPageError(null)
    try {
      await adminReorderCaseStudies({ data: { ids: next.map((s) => s.id) } })
      setNotice("Updated case study order.")
      await router.invalidate()
    } catch {
      setStudies(prev)
      setPageError("Could not reorder case studies.")
    } finally {
      setReordering(false)
    }
  }

  async function confirmDelete() {
    if (!deletingStudy) return
    setDeleting(true)
    setPageError(null)
    try {
      await adminDeleteCaseStudy({ data: { id: deletingStudy.id } })
      setStudies((prev) => prev.filter((s) => s.id !== deletingStudy.id))
      setNotice(`Deleted “${deletingStudy.org}”.`)
      setDeletingStudy(null)
      await router.invalidate()
    } catch {
      setPageError("Could not delete case study.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Case studies</h1>
          <p>
            Partner impact stories shown on the homepage and <code>/case-studies</code>.
          </p>
        </div>
        <div className="ad-actions">
          <Link to="/admin/cms/case-studies/$id" params={{ id: "new" }} className="dc-btn dc-btn-primary">
            <Plus aria-hidden />
            New case study
          </Link>
        </div>
      </header>

      <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
      <FormError message={pageError ?? undefined} />

      <section className="ad-card" aria-label="Case studies list">
        {studies.length === 0 ? (
          <div className="ad-empty">
            <BookOpen aria-hidden style={{ width: 28, height: 28, color: "var(--gk-blue-deep)" }} />
            <h2>No case studies yet</h2>
            <p>Create a partner impact story with approach steps, outcomes, and a client quote.</p>
            <Link to="/admin/cms/case-studies/$id" params={{ id: "new" }} className="dc-btn dc-btn-primary">
              <Plus aria-hidden />
              New case study
            </Link>
          </div>
        ) : (
          <ul className="ad-cms-list">
            {studies.map((study, index) => {
              const statSummary = statPlainSummary(study.card.stat)
              const shortStat =
                statSummary.length > 48 ? `${statSummary.slice(0, 47).trimEnd()}…` : statSummary
              return (
              <li key={study.id} className="ad-cms-row" {...drag.rowProps(index)}>
                <DragHandle {...drag.handleProps(index, studies.length, study.org)} />
                <div className="ad-landscape-thumb">
                  {study.card.cover.kind === "photo" ? (
                    <img
                      src={study.card.cover.src}
                      alt=""
                      style={{ objectPosition: study.card.cover.position ?? "50% 50%" }}
                      loading="lazy"
                    />
                  ) : (
                    <span className="ad-stat-thumb-line" title={statSummary || "Stat"}>
                      {shortStat || "Stat"}
                    </span>
                  )}
                </div>
                <div className="ad-cms-row-main">
                  <div className="ad-cms-row-title">
                    <Link
                      to="/admin/cms/case-studies/$id"
                      params={{ id: String(study.id) }}
                      className="ad-title-link"
                    >
                      {study.org}
                    </Link>
                    <span className="ad-chip" data-tone={study.published ? "teal" : "gold"}>
                      {study.published ? "Published" : "Draft"}
                    </span>
                    {study.featuredOnHome && (
                      <span className="ad-chip" data-tone="blue">
                        <Star aria-hidden />
                        Featured on home
                      </span>
                    )}
                  </div>
                  <div className="ad-cms-row-meta">
                    <span>/{study.slug}</span>
                    <span>· {audiences[study.audience].tag}</span>
                    {study.sectorTags.map((tag) => (
                      <span key={tag} className="ad-chip" data-tone={sectorInfo(tag).tone}>
                        {sectorInfo(tag).label}
                      </span>
                    ))}
                  </div>
                  <p className="ad-cms-row-excerpt">{study.card.title}</p>
                </div>
                <div className="ad-cms-row-actions">
                  {study.published && (
                    <a
                      href={`/case-studies/${study.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="dc-btn ad-btn-quiet ad-btn-sm"
                    >
                      <ExternalLink aria-hidden />
                      View live
                    </a>
                  )}
                  <Link
                    to="/admin/cms/case-studies/$id"
                    params={{ id: String(study.id) }}
                    className="dc-btn ad-btn-quiet ad-btn-sm"
                  >
                    <Pencil aria-hidden />
                    Edit
                  </Link>
                  <button
                    type="button"
                    className="dc-btn ad-btn-danger ad-btn-sm"
                    onClick={() => setDeletingStudy(study)}
                  >
                    <Trash2 aria-hidden />
                    Delete
                  </button>
                </div>
              </li>
              )
            })}
          </ul>
        )}
      </section>

      <ConfirmDelete
        open={Boolean(deletingStudy)}
        onOpenChange={(open) => !deleting && !open && setDeletingStudy(null)}
        noun="case study"
        name={deletingStudy?.org ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
