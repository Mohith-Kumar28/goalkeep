import type { D1Database, D1PreparedStatement } from 'cloudflare:workers'
import { about } from '@/content/design/about'
import { articleList } from '@/content/design/blog'
import { caseStudies } from '@/content/design/case-studies'
import { kickstarter } from '@/content/design/kickstarter'
import { literacyContent } from '@/content/design/literacy'
import { newsletter } from '@/content/design/newsletter'
import { partners } from '@/content/partners'
import { banner } from '@/content/site'
import type { CmsProgramDate } from './types'

export const DEFAULT_PROGRAM_DATES: ReadonlyArray<Omit<CmsProgramDate, 'id' | 'updatedAt'>> = [
  {
    programKey: 'kickstarter',
    programName: 'Kickstarter 3.0',
    cohortLabel: 'January 2027',
    deadlineDate: '',
    heroBadge: kickstarter.hero.badge,
    glanceText:
      kickstarter.glance.find((item) => item.id === 'cohort')?.text ??
      'Begins January 2027. Applications are now open!',
    primaryCtaLabel: kickstarter.hero.primary,
    applyUrl: kickstarter.applyUrl,
    applicationsOpen: true,
  },
  {
    programKey: 'data-literacy',
    programName: 'Data Literacy Program',
    cohortLabel: 'January 2027',
    deadlineDate: '',
    heroBadge: literacyContent.hero.badge,
    glanceText:
      literacyContent.glance.find((item) => item.icon === 'calendar')?.body ??
      'Begins January 2027. Register your interest now.',
    primaryCtaLabel: literacyContent.hero.primary,
    applyUrl: '#contact',
    applicationsOpen: true,
  },
]

export function defaultProgramDatesMap(): Record<string, CmsProgramDate> {
  const result: Record<string, CmsProgramDate> = {}
  for (const [index, entry] of DEFAULT_PROGRAM_DATES.entries()) {
    result[entry.programKey] = {
      id: index + 1,
      ...entry,
      updatedAt: '',
    }
  }
  return result
}

/**
 * Idempotently populates all 7 CMS tables and site settings from the static
 * content modules on first run. Uses INSERT OR IGNORE with deterministic keys
 * inside a single D1 batch so concurrent first requests cannot collide or
 * duplicate rows.
 */
export async function ensureCmsSeeded(db: D1Database): Promise<void> {
  const marker = await db
    .prepare("SELECT value FROM cms_settings WHERE key = 'seeded_v1'")
    .first()
  if (marker?.value === '1') return

  const statements: Array<D1PreparedStatement> = []

  for (const [index, partner] of partners.entries()) {
    const logoUrl = partner.url ?? `/logos/${partner.file}`
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cms_partners (id, name, kind, logo_url, sort_order, visible)
           VALUES (?, ?, ?, ?, ?, 1)`,
        )
        .bind(index + 1, partner.name, partner.kind, logoUrl, index),
    )
  }

  for (const [index, person] of about.team.people.entries()) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cms_team_members (id, name, role, bio, photo_url, photo_position, tone, sort_order, visible)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .bind(
          index + 1,
          person.name,
          person.role,
          person.bio,
          person.photo.src,
          person.photo.position,
          person.tone,
          index,
        ),
    )
  }

  statements.push(
    db
      .prepare(
        `INSERT OR IGNORE INTO cms_banner_items (id, text, link_label, link_url, enabled, sort_order)
         VALUES (1, ?, ?, ?, ?, 0)`,
      )
      .bind(banner.text, banner.link.label, banner.link.to, banner.enabled ? 1 : 0),
  )

  for (const date of DEFAULT_PROGRAM_DATES) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cms_program_dates
             (program_key, program_name, cohort_label, deadline_date, hero_badge, glance_text, primary_cta_label, apply_url, applications_open)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          date.programKey,
          date.programName,
          date.cohortLabel,
          date.deadlineDate,
          date.heroBadge,
          date.glanceText,
          date.primaryCtaLabel,
          date.applyUrl,
          date.applicationsOpen ? 1 : 0,
        ),
    )
  }

  for (const [index, edition] of newsletter.editions.entries()) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cms_newsletter_editions
             (edition_key, month, headline, lead, excerpt, cover_url, cover_alt, cover_width, cover_height,
              button_bg, button_fg, image_side, archive_nonprofit_url, archive_funder_url, published, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        )
        .bind(
          edition.id,
          edition.month,
          edition.headline,
          edition.lead,
          edition.excerpt,
          edition.image.src,
          edition.image.alt,
          edition.image.width,
          edition.image.height,
          edition.button.bg,
          edition.button.fg,
          edition.imageSide,
          edition.archive.value.nonprofit,
          edition.archive.value.funder,
          index,
        ),
    )
  }

  for (const [index, study] of caseStudies.entries()) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cms_case_studies
             (slug, org, audience, service, sector_tags_json, read_time, headline_lead, headline_em, intro,
              card_json, hero_json, background_json, steps_json, outcomes_json, reinforced_json, testimonial_json,
              featured_on_home, published, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
        )
        .bind(
          study.slug,
          study.org,
          study.audience,
          study.service,
          JSON.stringify(study.sectorTags),
          study.readTime,
          study.headline.lead,
          study.headline.em,
          study.intro,
          JSON.stringify(study.card),
          JSON.stringify(study.hero),
          JSON.stringify(study.background),
          JSON.stringify(study.steps),
          JSON.stringify(study.outcomes),
          JSON.stringify(study.reinforced),
          study.testimonial ? JSON.stringify(study.testimonial) : null,
          index,
        ),
    )
  }

  for (const [index, article] of articleList.entries()) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO cms_blog_posts
             (slug, title, standfirst, category_label, category_tone, status_label, read_time,
              meta_title, meta_description, author_json, hero_json, body_json, related_json, published, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        )
        .bind(
          article.slug,
          article.title,
          article.standfirst,
          article.category.label,
          article.category.tone,
          article.status,
          article.readTime,
          article.meta.title,
          article.meta.description,
          JSON.stringify(article.author),
          JSON.stringify(article.hero),
          JSON.stringify(article.body),
          JSON.stringify(article.related),
          index,
        ),
    )
  }

  const initialBlogLive = import.meta.env.VITE_BLOG_LIVE === 'true' ? '1' : '0'
  statements.push(
    db
      .prepare(`INSERT OR IGNORE INTO cms_settings (key, value) VALUES ('blog_live', ?)`)
      .bind(initialBlogLive),
  )
  statements.push(
    db.prepare(`INSERT OR IGNORE INTO cms_settings (key, value) VALUES ('seeded_v1', '1')`),
  )

  await db.batch(statements)
}
