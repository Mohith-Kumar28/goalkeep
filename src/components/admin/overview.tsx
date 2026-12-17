import { Link, useRouter } from "@tanstack/react-router"
import { ArrowRight, BarChart3, Check, Download, Mail } from "lucide-react"
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import { collections } from "@/server/admin/collections"
import type { OverviewResult } from "@/server/admin/api"
import { adminSaveAnalyticsSettings, adminSaveNotificationEmail } from "@/server/cms/admin-api"
import { CMS_SECTIONS } from "@/server/cms/types"
import type { CmsAnalyticsSettings, CmsCounts, CmsNotificationSettings } from "@/server/cms/types"
import { collectionIcons } from "./collection-icons"
import { cmsSectionIcons, cmsSectionRoutes, cmsSummaryLine } from "./cms/cms-icons"
import { FieldError, FormError, StatusNotice } from "./cms/ui"
import { When, titleOf } from "./format"

function NotificationEmailCard({ initial }: { initial: CmsNotificationSettings }) {
  const router = useRouter()
  const [saved, setSaved] = useState(initial)
  const [value, setValue] = useState(initial.notificationEmail)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    setSaved(initial)
    setValue(initial.notificationEmail)
  }, [initial.notificationEmail, initial.fallbackEmail])

  const dirty = value.trim() !== saved.notificationEmail

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setErrors({})
    setNotice(null)
    try {
      const result = await adminSaveNotificationEmail({ data: { notificationEmail: value } })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      setSaved(result.item)
      setValue(result.item.notificationEmail)
      setNotice(
        result.item.notificationEmail
          ? "Saved notification email."
          : "Cleared custom address. Notifications will use the default email.",
      )
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save notification email. Try again." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="ad-card ad-notify-card" aria-labelledby="notification-email-heading">
      <div className="ad-card-head">
        <h2 id="notification-email-heading" className="ad-notify-title">
          <Mail aria-hidden />
          Notification email
        </h2>
        <span className="ad-chip" data-tone={saved.notificationEmail ? "teal" : undefined}>
          {saved.notificationEmail ? "Custom" : "Default"}
        </span>
      </div>
      <form className="ad-notify-body" onSubmit={onSubmit} noValidate>
        <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
        <FormError message={errors._form} />
        <div className="ad-field">
          <label className="ad-label" htmlFor="notification-email">
            Send form notifications to
          </label>
          <div className="ad-notify-row">
            <input
              id="notification-email"
              type="text"
              className="ad-input"
              value={value}
              maxLength={500}
              placeholder={saved.fallbackEmail || "team@goalkeep.org"}
              aria-invalid={Boolean(errors.notificationEmail)}
              aria-describedby="notification-email-hint"
              onChange={(event) => {
                setValue(event.target.value)
                if (errors.notificationEmail) setErrors((prev) => ({ ...prev, notificationEmail: "" }))
              }}
            />
            <button
              type="submit"
              className="dc-btn dc-btn-primary"
              disabled={saving || !dirty}
            >
              <Check aria-hidden />
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
          <FieldError message={errors.notificationEmail} />
          <span id="notification-email-hint" className="ad-hint">
            Separate multiple addresses with commas.{" "}
            {saved.fallbackEmail
              ? `Leave blank to use the default (${saved.fallbackEmail}).`
              : "Leave blank to use the default environment recipient."}
          </span>
        </div>
      </form>
    </section>
  )
}

export function AnalyticsTagsCard({ initial }: { initial: CmsAnalyticsSettings }) {
  const router = useRouter()
  const [saved, setSaved] = useState(initial)
  const [gaId, setGaId] = useState(initial.gaMeasurementId)
  const [liId, setLiId] = useState(initial.linkedinPartnerId)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    setSaved(initial)
    setGaId(initial.gaMeasurementId)
    setLiId(initial.linkedinPartnerId)
  }, [
    initial.gaMeasurementId,
    initial.linkedinPartnerId,
    initial.fallbackGaMeasurementId,
    initial.fallbackLinkedinPartnerId,
  ])

  const dirty = gaId.trim() !== saved.gaMeasurementId || liId.trim() !== saved.linkedinPartnerId
  const activeCount =
    Number(Boolean(saved.gaMeasurementId || saved.fallbackGaMeasurementId)) +
    Number(Boolean(saved.linkedinPartnerId || saved.fallbackLinkedinPartnerId))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setErrors({})
    setNotice(null)
    try {
      const result = await adminSaveAnalyticsSettings({
        data: { gaMeasurementId: gaId, linkedinPartnerId: liId },
      })
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      setSaved(result.item)
      setGaId(result.item.gaMeasurementId)
      setLiId(result.item.linkedinPartnerId)
      setNotice("Saved analytics tags.")
      await router.invalidate()
    } catch {
      setErrors({ _form: "Could not save analytics tags. Try again." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="ad-card ad-notify-card" aria-labelledby="analytics-tags-heading">
      <div className="ad-card-head">
        <h2 id="analytics-tags-heading" className="ad-notify-title">
          <BarChart3 aria-hidden />
          Analytics &amp; tracking tags
        </h2>
        <span className="ad-chip" data-tone={activeCount > 0 ? "teal" : undefined}>
          {activeCount > 0 ? `${activeCount} active` : "Not set"}
        </span>
      </div>
      <form className="ad-notify-body" onSubmit={onSubmit} noValidate>
        <StatusNotice message={notice} onDismiss={() => setNotice(null)} />
        <FormError message={errors._form} />
        <div className="ad-grid-2">
          <div className="ad-field">
            <label className="ad-label" htmlFor="ga-measurement-id">
              Google Analytics / Tag Manager ID
            </label>
            <input
              id="ga-measurement-id"
              type="text"
              className="ad-input"
              value={gaId}
              maxLength={40}
              placeholder={saved.fallbackGaMeasurementId || "G-XXXXXXXXXX or GTM-XXXXXXXX"}
              aria-invalid={Boolean(errors.gaMeasurementId)}
              onChange={(event) => {
                setGaId(event.target.value)
                if (errors.gaMeasurementId) setErrors((prev) => ({ ...prev, gaMeasurementId: "" }))
              }}
            />
            <FieldError message={errors.gaMeasurementId} />
          </div>
          <div className="ad-field">
            <label className="ad-label" htmlFor="linkedin-partner-id">
              LinkedIn Insight Tag Partner ID
            </label>
            <input
              id="linkedin-partner-id"
              type="text"
              className="ad-input"
              value={liId}
              maxLength={30}
              placeholder={saved.fallbackLinkedinPartnerId || "1234567"}
              aria-invalid={Boolean(errors.linkedinPartnerId)}
              onChange={(event) => {
                setLiId(event.target.value)
                if (errors.linkedinPartnerId) setErrors((prev) => ({ ...prev, linkedinPartnerId: "" }))
              }}
            />
            <FieldError message={errors.linkedinPartnerId} />
          </div>
        </div>
        <div className="ad-notify-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <span className="ad-hint">
            Loaded on public pages only (never in admin). Leave blank to disable or use the environment default.
          </span>
          <button type="submit" className="dc-btn dc-btn-primary" disabled={saving || !dirty}>
            <Check aria-hidden />
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </section>
  )
}

export function Overview({
  data,
  cms,
  notifications,
  analytics,
}: {
  data: OverviewResult
  cms: CmsCounts
  notifications: CmsNotificationSettings
  analytics: CmsAnalyticsSettings
}) {
  const feed = data.collections
    .flatMap((entry) => entry.latest.map((row) => ({ id: entry.id, row })))
    .sort((a, b) => String(b.row.created_at).localeCompare(String(a.row.created_at)))
    .slice(0, 10)

  return (
    <>
      <header className="ad-head">
        <div>
          <h1>Overview</h1>
          <p>Submissions collected from the site and live website content you can edit.</p>
        </div>
      </header>

      <div className="ad-tiles">
        {data.collections.map((entry) => {
          const collection = collections[entry.id]
          const Icon = collectionIcons[entry.id]
          return (
            <section key={entry.id} className="ad-card ad-tile" aria-label={collection.label}>
              <div className="ad-tile-top">
                <Icon aria-hidden />
                {collection.label}
              </div>
              <div className="ad-tile-total num">{entry.total}</div>
              <div className="ad-tile-week">
                <strong className="num">+{entry.lastWeek}</strong> in the last 7 days
              </div>
              <div className="ad-tile-links">
                <Link to="/admin/$collection" params={{ collection: entry.id }}>
                  View all
                </Link>
                <a href={`/api/admin/export/${entry.id}.csv`} download>
                  <Download aria-hidden style={{ width: 14, height: 14 }} />
                  CSV
                </a>
              </div>
            </section>
          )
        })}
      </div>

      <NotificationEmailCard initial={notifications} />

      <AnalyticsTagsCard initial={analytics} />

      <section className="ad-section" aria-labelledby="website-content-heading">
        <div className="ad-section-head">
          <div>
            <h2 id="website-content-heading">Website content</h2>
            <p className="ad-hint">Edit banners, cohort deadlines, partners, team profiles, editions, case studies, and blog posts.</p>
          </div>
        </div>
        <div className="ad-cms-grid">
          {CMS_SECTIONS.map((section) => {
            const Icon = cmsSectionIcons[section.id]
            const summary = cmsSummaryLine(section.id, cms)
            return (
              <section key={section.id} className="ad-card ad-cms-tile" aria-label={section.label}>
                <div className="ad-tile-top">
                  <Icon aria-hidden />
                  <span>{section.label}</span>
                  {summary.tone && (
                    <span className="ad-chip" data-tone={summary.tone} style={{ marginLeft: "auto" }}>
                      {summary.headline}
                    </span>
                  )}
                </div>
                {!summary.tone && <div className="ad-cms-stat num">{summary.headline}</div>}
                <p className="ad-cms-detail">{summary.detail}</p>
                <div className="ad-tile-links">
                  <Link to={cmsSectionRoutes[section.id]}>
                    Manage
                    <ArrowRight aria-hidden style={{ width: 14, height: 14 }} />
                  </Link>
                </div>
              </section>
            )
          })}
        </div>
      </section>

      <section className="ad-card" aria-labelledby="recent">
        <div className="ad-card-head">
          <h2 id="recent">Recent activity</h2>
        </div>
        {feed.length === 0 ? (
          <div className="ad-empty">
            <h2>Nothing yet</h2>
            <p>New enquiries, sign-ups and quiz responses will appear here as they come in.</p>
          </div>
        ) : (
          <ul className="ad-feed">
            {feed.map(({ id, row }) => {
              const collection = collections[id]
              const Icon = collectionIcons[id]
              return (
                <li key={`${id}-${row.id}`}>
                  <Link to="/admin/$collection/$id" params={{ collection: id, id: String(row.id) }}>
                    <span className="ad-feed-icon">
                      <Icon aria-hidden />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span className="ad-feed-title" style={{ display: "block" }}>
                        {titleOf(collection, row)}
                      </span>
                      <span className="ad-feed-sub" style={{ display: "block" }}>
                        {collection.singular[0].toUpperCase() + collection.singular.slice(1)}
                        {row.organization ? ` · ${row.organization}` : ""}
                      </span>
                    </span>
                    <When iso={String(row.created_at)} mode="relative" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
