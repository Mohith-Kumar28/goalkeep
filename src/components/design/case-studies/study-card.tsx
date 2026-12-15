import { ArrowIcon } from '../icons'
import { SiteLink } from '../site-link'
import { tones } from '../tones'
import { audiences, caseStudyHref, sectorInfo } from '@/content/design/case-studies'
import type { CaseStudy } from '@/content/design/case-studies'

export type CaseStudyStat = CaseStudy['card']['stat']

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Keeps only safe inline emphasis tags for stat card rendering and live admin previews. */
export function sanitizeStatHtml(input: string): string {
  const withoutBlocks = input
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  return withoutBlocks
    .replace(/<[^>]*>/g, (tag) => {
      if (/^<\s*strong(?:\s[^>]*)?>$/i.test(tag)) return '<strong>'
      if (/^<\s*\/\s*strong\s*>$/i.test(tag)) return '</strong>'
      if (/^<\s*em(?:\s[^>]*)?>$/i.test(tag)) return '<em>'
      if (/^<\s*\/\s*em\s*>$/i.test(tag)) return '</em>'
      if (/^<\s*br(?:\s[^>]*)?\/?\s*>$/i.test(tag)) return '<br>'
      return ''
    })
    .replace(/<\/?[a-zA-Z!][^>]*$/g, '')
}

/** Returns inline HTML for the highlight stat field, migrating legacy value + label when `text` is absent. */
export function statInitialText(stat: CaseStudyStat): string {
  const existing = stat.text?.trim()
  if (existing) return existing
  const value = stat.value.trim()
  const label = stat.label.trim()
  if (value && label) return `<strong>${escapeHtml(value)}</strong> ${escapeHtml(label)}`
  if (value) return `<strong>${escapeHtml(value)}</strong>`
  return escapeHtml(label)
}

/** Strips HTML tags to produce a plain-text summary for thumbnails and compact labels. */
export function statPlainSummary(stat: CaseStudyStat): string {
  const existing = stat.text?.trim()
  if (existing) {
    return existing
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }
  return [stat.value.trim(), stat.label.trim()].filter(Boolean).join(' ')
}

export function StudyCard({ study, wide = false }: { study: CaseStudy; wide?: boolean }) {
  const { card } = study
  return (
    <SiteLink href={caseStudyHref(study.slug)} className={`dc-cs-card dc-lift${wide ? ' dc-cs-wide' : ''}`}>
      <div className="dc-cs-cover">
        {card.cover.kind === 'photo' ? (
          <img src={card.cover.src} alt={card.cover.alt} style={{ objectPosition: card.cover.position }} />
        ) : (
          <div className="dc-cs-type">
            <StatFigure stat={card.stat} size={64} labelSize={16} />
          </div>
        )}
      </div>
      <div className="dc-cs-card-body">
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {study.sectorTags.map((id) => (
            <span key={id} className="dc-cs-tag" style={{ background: tones[sectorInfo(id).tone].bg, color: tones[sectorInfo(id).tone].ink }}>
              {sectorInfo(id).label}
            </span>
          ))}
          <span className="dc-cs-tag" style={{ background: '#F1F4FA', color: '#2F4D9F' }}>
            {audiences[study.audience].tag}
          </span>
        </span>
        <span className="dc-cs-card-title">{card.title}</span>
        <span className="dc-cs-card-summary dc-cs-sum-desktop">{card.summary}</span>
        {card.mobileSummary && <span className="dc-cs-card-summary dc-cs-sum-mobile">{card.mobileSummary}</span>}
        <span className="dc-tlink" style={{ marginTop: 'auto', paddingTop: 6, alignSelf: 'flex-start' }}>
          Read case study <ArrowIcon />
        </span>
      </div>
    </SiteLink>
  )
}

export function StatFigure({
  stat,
  size,
  labelSize,
}: {
  stat: CaseStudyStat
  size: number
  labelSize: number
}) {
  const richText = stat.text?.trim()
  if (richText) {
    return (
      <span
        className="[&_em]:italic [&_strong]:font-extrabold [&_strong]:text-white"
        style={{
          display: 'block',
          fontSize: size > 64 ? 26 : 20,
          fontWeight: 500,
          lineHeight: 1.35,
          letterSpacing: '-0.015em',
          maxWidth: '24ch',
          color: 'rgba(255,255,255,0.92)',
        }}
        dangerouslySetInnerHTML={{ __html: sanitizeStatHtml(richText) }}
      />
    )
  }

  return (
    <>
      <span style={{ fontSize: size, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em', color: '#FFFFFF' }}>
        {stat.value}
      </span>
      <span
        style={{
          display: 'block',
          marginTop: size > 64 ? 10 : 8,
          fontSize: labelSize,
          lineHeight: 1.45,
          maxWidth: '26ch',
          color: size > 64 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.9)',
        }}
      >
        {stat.label}
      </span>
    </>
  )
}
