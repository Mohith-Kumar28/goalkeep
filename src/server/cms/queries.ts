import type { D1Database } from 'cloudflare:workers'
import type { Tone } from '@/components/design/tones'
import { about } from '@/content/design/about'
import type { Person } from '@/content/design/about'
import { articleList } from '@/content/design/blog'
import type { Article, ArticleBlock, RelatedPost } from '@/content/design/blog'
import { caseStudies, caseStudyHref } from '@/content/design/case-studies'
import type { Audience, CaseStudy, Sector } from '@/content/design/case-studies'
import { newsletter } from '@/content/design/newsletter'
import type { Edition } from '@/content/design/newsletter'
import { partnerGroups } from '@/content/partners'
import { banner, blogLive as defaultBlogLive } from '@/content/site'
import type { PartnerLogo } from '@/content/types'
import { blogPostCard, blogPostHref, caseStudyCard, refreshRelated } from './related'
import { defaultProgramDatesMap, ensureCmsSeeded } from './seed'
import { STATIC_SITE_MEDIA } from './static-media'
import type {
  CmsBannerItem,
  CmsBlogPost,
  CmsCaseStudy,
  CmsCounts,
  CmsMediaItem,
  CmsNewsletterEdition,
  CmsPartner,
  CmsProgramDate,
  CmsSiteConfig,
  CmsSiteSettings,
  CmsTeamMember,
  EditionImageSide,
  PartnerKind,
  SaveResult,
} from './types'
import {
  parseAnalyticsSettings,
  parseBannerItemInput,
  parseBlogPostInput,
  parseCaseStudyInput,
  parseEditionInput,
  parseNotificationEmail,
  parsePartnerInput,
  parseProgramDateInput,
  parseTeamMemberInput,
} from './validate'

type DbRow = Record<string, unknown>

const str = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback

const num = (value: unknown, fallback = 0): number => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const bool = (value: unknown): boolean => value === 1 || value === true || value === '1'

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

const isUniqueError = (error: unknown): boolean =>
  error instanceof Error && /UNIQUE/i.test(error.message)

const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"

// ---------------------------------------------------------------------------
// Row-to-domain mappers
// ---------------------------------------------------------------------------

export function rowToPartner(row: DbRow): CmsPartner {
  const kind: PartnerKind = str(row.kind) === 'funder' ? 'funder' : 'org'
  return {
    id: num(row.id),
    name: str(row.name),
    kind,
    logoUrl: str(row.logo_url),
    sortOrder: num(row.sort_order),
    visible: bool(row.visible),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

export function rowToTeamMember(row: DbRow): CmsTeamMember {
  const toneRaw = str(row.tone)
  const tone: Tone =
    toneRaw === 'blue' || toneRaw === 'teal' || toneRaw === 'coral' ? toneRaw : 'gold'
  return {
    id: num(row.id),
    name: str(row.name),
    role: str(row.role),
    bio: str(row.bio),
    photoUrl: str(row.photo_url),
    photoPosition: str(row.photo_position, '50% 30%'),
    tone,
    sortOrder: num(row.sort_order),
    visible: bool(row.visible),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

export function rowToBannerItem(row: DbRow): CmsBannerItem {
  return {
    id: num(row.id),
    text: str(row.text),
    linkLabel: str(row.link_label),
    linkUrl: str(row.link_url),
    enabled: bool(row.enabled),
    sortOrder: num(row.sort_order),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

export function rowToProgramDate(row: DbRow): CmsProgramDate {
  return {
    id: num(row.id),
    programKey: str(row.program_key),
    programName: str(row.program_name),
    cohortLabel: str(row.cohort_label),
    deadlineDate: str(row.deadline_date),
    heroBadge: str(row.hero_badge),
    glanceText: str(row.glance_text),
    primaryCtaLabel: str(row.primary_cta_label),
    applyUrl: str(row.apply_url, '#contact'),
    applicationsOpen: bool(row.applications_open),
    updatedAt: str(row.updated_at),
  }
}

export function rowToEdition(row: DbRow): CmsNewsletterEdition {
  const imageSide: EditionImageSide = str(row.image_side) === 'right' ? 'right' : 'left'
  return {
    id: num(row.id),
    editionKey: str(row.edition_key),
    month: str(row.month),
    headline: str(row.headline),
    lead: str(row.lead),
    excerpt: str(row.excerpt),
    coverUrl: str(row.cover_url),
    coverAlt: str(row.cover_alt),
    coverWidth: num(row.cover_width, 1600),
    coverHeight: num(row.cover_height, 1073),
    buttonBg: str(row.button_bg, '#F08A78'),
    buttonFg: str(row.button_fg, '#14131A'),
    imageSide,
    archiveNonprofitUrl: str(row.archive_nonprofit_url),
    archiveFunderUrl: str(row.archive_funder_url),
    published: bool(row.published),
    sortOrder: num(row.sort_order),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

export function rowToCaseStudy(row: DbRow): CmsCaseStudy {
  const audienceRaw = str(row.audience)
  const audience: Audience =
    audienceRaw === 'fund' || audienceRaw === 'eco' ? audienceRaw : 'np'
  const testimonial = row.testimonial_json
    ? parseJson<CaseStudy['testimonial'] | undefined>(row.testimonial_json, undefined)
    : undefined

  return {
    id: num(row.id),
    slug: str(row.slug),
    org: str(row.org),
    audience,
    service: str(row.service),
    sectorTags: parseJson<Array<Sector>>(row.sector_tags_json, []),
    readTime: num(row.read_time, 4),
    headlineLead: str(row.headline_lead),
    headlineEm: str(row.headline_em),
    intro: str(row.intro),
    card: parseJson<CaseStudy['card']>(row.card_json, {
      title: '',
      summary: '',
      stat: { value: '', label: '' },
      cover: { kind: 'stat' },
    }),
    hero: parseJson<CaseStudy['hero']>(row.hero_json, { kind: 'stat' }),
    background: parseJson<CaseStudy['background']>(row.background_json, {
      aside: { kind: 'panel', quote: '' },
      paragraphs: [],
      points: [],
    }),
    steps: parseJson<CaseStudy['steps']>(row.steps_json, []),
    outcomes: parseJson<CaseStudy['outcomes']>(row.outcomes_json, { lead: '', cards: [] }),
    reinforced: parseJson<Array<string>>(row.reinforced_json, []),
    ...(testimonial ? { testimonial } : {}),
    featuredOnHome: bool(row.featured_on_home),
    published: bool(row.published),
    sortOrder: num(row.sort_order),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

export function rowToBlogPost(row: DbRow): CmsBlogPost {
  const toneRaw = str(row.category_tone)
  const categoryTone: Tone =
    toneRaw === 'gold' || toneRaw === 'blue' || toneRaw === 'coral' ? toneRaw : 'teal'

  return {
    id: num(row.id),
    slug: str(row.slug),
    title: str(row.title),
    standfirst: str(row.standfirst),
    categoryLabel: str(row.category_label),
    categoryTone,
    statusLabel: str(row.status_label, 'Published'),
    readTime: str(row.read_time, '5 min read'),
    metaTitle: str(row.meta_title),
    metaDescription: str(row.meta_description),
    author: parseJson<Article['author']>(row.author_json, {
      name: '',
      role: '',
      photo: '',
      bio: '',
    }),
    hero: parseJson<Article['hero']>(row.hero_json, {
      src: '',
      alt: '',
      caption: '',
      objectPosition: '50% 50%',
    }),
    body: parseJson<Array<ArticleBlock>>(row.body_json, []),
    related: parseJson<Array<RelatedPost>>(row.related_json, []),
    published: bool(row.published),
    sortOrder: num(row.sort_order),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

export function rowToMediaItem(row: DbRow): CmsMediaItem {
  const id = str(row.id)
  return {
    id,
    filename: str(row.filename),
    contentType: str(row.content_type),
    sizeBytes: num(row.size_bytes),
    url: `/api/media/${id}`,
    source: 'upload',
    createdAt: str(row.created_at),
  }
}

// ---------------------------------------------------------------------------
// Domain-to-public converters
// ---------------------------------------------------------------------------

export function editionToPublic(row: CmsNewsletterEdition): Edition {
  return {
    id: row.editionKey,
    month: row.month,
    headline: row.headline,
    lead: row.lead,
    excerpt: row.excerpt,
    image: {
      src: row.coverUrl,
      width: row.coverWidth,
      height: row.coverHeight,
      alt: row.coverAlt,
    },
    button: { bg: row.buttonBg, fg: row.buttonFg },
    imageSide: row.imageSide,
    archive: {
      value: {
        nonprofit: row.archiveNonprofitUrl,
        funder: row.archiveFunderUrl,
      },
    },
  }
}

export function partnerRowsToGroups(
  rows: Array<CmsPartner>,
): Array<{ label: string; logos: Array<PartnerLogo> }> {
  const toLogo = (row: CmsPartner): PartnerLogo => ({
    id: row.id,
    file: row.logoUrl.startsWith('/logos/') ? row.logoUrl.slice('/logos/'.length) : row.logoUrl,
    url: row.logoUrl,
    name: row.name,
    kind: row.kind,
  })

  const orgs = rows.filter((p) => p.kind === 'org').map(toLogo)
  const funders = rows.filter((p) => p.kind === 'funder').map(toLogo)

  return [
    { label: 'Nonprofits', logos: orgs },
    { label: 'Funders & intermediaries', logos: funders },
  ].filter((group) => group.logos.length > 0)
}

export function teamRowsToPeople(rows: Array<CmsTeamMember>): Array<Person> {
  return rows.map((row) => ({
    name: row.name,
    role: row.role,
    bio: row.bio,
    photo: { src: row.photoUrl, position: row.photoPosition },
    tone: row.tone,
  }))
}

export function caseStudyToPublic(row: CmsCaseStudy): CaseStudy {
  return {
    slug: row.slug,
    org: row.org,
    sectorTags: row.sectorTags,
    audience: row.audience,
    service: row.service,
    card: row.card,
    readTime: row.readTime,
    headline: { lead: row.headlineLead, em: row.headlineEm },
    intro: row.intro,
    hero: row.hero,
    background: row.background,
    steps: row.steps,
    outcomes: row.outcomes,
    reinforced: row.reinforced,
    ...(row.testimonial ? { testimonial: row.testimonial } : {}),
  }
}

export function blogPostToPublic(row: CmsBlogPost): Article {
  return {
    slug: row.slug,
    meta: { title: row.metaTitle, description: row.metaDescription },
    category: { label: row.categoryLabel, tone: row.categoryTone },
    title: row.title,
    standfirst: row.standfirst,
    author: row.author,
    status: row.statusLabel,
    readTime: row.readTime,
    hero: row.hero,
    body: row.body,
    related: row.related,
  }
}

// ---------------------------------------------------------------------------
// Public queries (graceful static fallback if CMS migration hasn't run yet)
// ---------------------------------------------------------------------------

function staticSiteConfig(envFallback?: {
  gaMeasurementId?: string
  linkedinPartnerId?: string
}): CmsSiteConfig {
  return {
    bannerItems: banner.enabled
      ? [
          {
            id: 1,
            text: banner.text,
            linkLabel: banner.link.label,
            linkUrl: banner.link.to,
            enabled: true,
            sortOrder: 0,
            createdAt: '',
            updatedAt: '',
          },
        ]
      : [],
    blogLive: defaultBlogLive,
    gaMeasurementId: envFallback?.gaMeasurementId?.trim() ?? '',
    linkedinPartnerId: envFallback?.linkedinPartnerId?.trim() ?? '',
  }
}

export async function queryPublicSiteConfig(
  db: D1Database,
  envFallback?: { gaMeasurementId?: string; linkedinPartnerId?: string },
): Promise<CmsSiteConfig> {
  try {
    await ensureCmsSeeded(db)
    const [bannersResult, settingsResult] = await Promise.all([
      db
        .prepare(
          'SELECT * FROM cms_banner_items WHERE enabled = 1 ORDER BY sort_order ASC, id ASC',
        )
        .all(),
      db
        .prepare(
          "SELECT key, value FROM cms_settings WHERE key IN ('blog_live', 'ga_measurement_id', 'linkedin_partner_id')",
        )
        .all(),
    ])
    const settingsMap = new Map(
      settingsResult.results.map((row) => [str(row.key), str(row.value).trim()]),
    )
    const blogRaw = settingsMap.get('blog_live')
    const gaRaw = settingsMap.get('ga_measurement_id') || envFallback?.gaMeasurementId?.trim() || ''
    const liRaw =
      settingsMap.get('linkedin_partner_id') || envFallback?.linkedinPartnerId?.trim() || ''
    const parsedAnalytics = parseAnalyticsSettings({
      gaMeasurementId: gaRaw,
      linkedinPartnerId: liRaw,
    })
    return {
      bannerItems: bannersResult.results.map(rowToBannerItem),
      blogLive: blogRaw !== undefined ? blogRaw === '1' : defaultBlogLive,
      gaMeasurementId: parsedAnalytics.ok ? parsedAnalytics.value.gaMeasurementId : '',
      linkedinPartnerId: parsedAnalytics.ok ? parsedAnalytics.value.linkedinPartnerId : '',
    }
  } catch {
    return staticSiteConfig(envFallback)
  }
}

export async function queryPublicPartnerGroups(
  db: D1Database,
): Promise<Array<{ label: string; logos: Array<PartnerLogo> }>> {
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare('SELECT * FROM cms_partners WHERE visible = 1 ORDER BY sort_order ASC, id ASC')
      .all()
    return partnerRowsToGroups(results.map(rowToPartner))
  } catch {
    return partnerGroups
  }
}

export async function queryPublicTeam(db: D1Database): Promise<Array<Person>> {
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare('SELECT * FROM cms_team_members WHERE visible = 1 ORDER BY sort_order ASC, id ASC')
      .all()
    return teamRowsToPeople(results.map(rowToTeamMember))
  } catch {
    return about.team.people
  }
}

export async function queryPublicProgramDates(
  db: D1Database,
): Promise<Record<string, CmsProgramDate>> {
  const defaults = defaultProgramDatesMap()
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare('SELECT * FROM cms_program_dates ORDER BY id ASC')
      .all()
    const map: Record<string, CmsProgramDate> = { ...defaults }
    for (const row of results) {
      const item = rowToProgramDate(row)
      map[item.programKey] = item
    }
    return map
  } catch {
    return defaults
  }
}

export async function queryPublicNewsletterEditions(db: D1Database): Promise<Array<Edition>> {
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare(
        'SELECT * FROM cms_newsletter_editions WHERE published = 1 ORDER BY sort_order ASC, id ASC',
      )
      .all()
    return results.map((row) => editionToPublic(rowToEdition(row)))
  } catch {
    return newsletter.editions
  }
}

export async function queryNewsletterEditionById(
  db: D1Database,
  editionKey: string,
): Promise<Edition | null> {
  try {
    await ensureCmsSeeded(db)
    const row = await db
      .prepare('SELECT * FROM cms_newsletter_editions WHERE edition_key = ? AND published = 1')
      .bind(editionKey)
      .first()
    return row ? editionToPublic(rowToEdition(row)) : null
  } catch {
    return newsletter.editions.find((edition) => edition.id === editionKey) ?? null
  }
}

export async function queryPublicCaseStudies(
  db: D1Database,
): Promise<Array<CaseStudy & { featuredOnHome: boolean }>> {
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare('SELECT * FROM cms_case_studies WHERE published = 1 ORDER BY sort_order ASC, id ASC')
      .all()
    return results.map((row) => {
      const study = rowToCaseStudy(row)
      return { ...caseStudyToPublic(study), featuredOnHome: study.featuredOnHome }
    })
  } catch {
    return caseStudies.map((study) => ({ ...study, featuredOnHome: true }))
  }
}

export async function queryPublicCaseStudyBySlug(
  db: D1Database,
  slug: string,
): Promise<CaseStudy | null> {
  try {
    await ensureCmsSeeded(db)
    const row = await db
      .prepare('SELECT * FROM cms_case_studies WHERE slug = ? AND published = 1')
      .bind(slug)
      .first()
    return row ? caseStudyToPublic(rowToCaseStudy(row)) : null
  } catch {
    return caseStudies.find((study) => study.slug === slug) ?? null
  }
}

export async function queryPublicBlogPosts(db: D1Database): Promise<Array<Article>> {
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare('SELECT * FROM cms_blog_posts WHERE published = 1 ORDER BY sort_order ASC, id ASC')
      .all()
    return results.map((row) => blogPostToPublic(rowToBlogPost(row)))
  } catch {
    return articleList
  }
}

export async function queryPublicBlogPostBySlug(
  db: D1Database,
  slug: string,
): Promise<Article | null> {
  try {
    await ensureCmsSeeded(db)
    const row = await db
      .prepare('SELECT * FROM cms_blog_posts WHERE slug = ? AND published = 1')
      .bind(slug)
      .first()
    if (!row) return null
    const article = blogPostToPublic(rowToBlogPost(row))
    if (article.related.length === 0) return article
    const [posts, studies] = await Promise.all([queryPublicBlogPosts(db), queryPublicCaseStudies(db)])
    const live = [...posts.map(blogPostCard), ...studies.map(caseStudyCard)]
    return { ...article, related: refreshRelated(article.related, live) }
  } catch {
    return articleList.find((article) => article.slug === slug) ?? null
  }
}

// ---------------------------------------------------------------------------
// Admin queries
// ---------------------------------------------------------------------------

export async function getSiteSettings(db: D1Database): Promise<CmsSiteSettings> {
  await ensureCmsSeeded(db)
  const row = await db.prepare("SELECT value FROM cms_settings WHERE key = 'blog_live'").first()
  return { blogLive: row ? row.value === '1' : defaultBlogLive }
}

export async function saveSiteSettings(
  db: D1Database,
  settings: CmsSiteSettings,
): Promise<CmsSiteSettings> {
  await ensureCmsSeeded(db)
  await db
    .prepare(
      `INSERT INTO cms_settings (key, value, updated_at) VALUES ('blog_live', ?, ${NOW_SQL})
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .bind(settings.blogLive ? '1' : '0')
    .run()
  return { blogLive: settings.blogLive }
}

export async function getNotificationEmail(db: D1Database): Promise<string> {
  try {
    await ensureCmsSeeded(db)
    const row = await db
      .prepare("SELECT value FROM cms_settings WHERE key = 'notification_email'")
      .first()
    return str(row?.value).trim()
  } catch {
    return ''
  }
}

export async function saveNotificationEmail(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<{ notificationEmail: string }>> {
  await ensureCmsSeeded(db)
  const parsed = parseNotificationEmail(raw)
  if (!parsed.ok) return parsed
  await db
    .prepare(
      `INSERT INTO cms_settings (key, value, updated_at) VALUES ('notification_email', ?, ${NOW_SQL})
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .bind(parsed.value)
    .run()
  return { ok: true, item: { notificationEmail: parsed.value } }
}

export async function resolveNotificationEmails(
  db: D1Database,
  fallbackEnv?: string,
): Promise<Array<string>> {
  const configured = await getNotificationEmail(db)
  const source = configured || fallbackEnv || ''
  return source
    .split(/[,;\n]+/)
    .map((address) => address.trim())
    .filter(Boolean)
}

export async function getAnalyticsSettings(
  db: D1Database,
): Promise<{ gaMeasurementId: string; linkedinPartnerId: string }> {
  try {
    await ensureCmsSeeded(db)
    const { results } = await db
      .prepare(
        "SELECT key, value FROM cms_settings WHERE key IN ('ga_measurement_id', 'linkedin_partner_id')",
      )
      .all()
    const map = new Map(results.map((row) => [str(row.key), str(row.value).trim()]))
    return {
      gaMeasurementId: map.get('ga_measurement_id') ?? '',
      linkedinPartnerId: map.get('linkedin_partner_id') ?? '',
    }
  } catch {
    return { gaMeasurementId: '', linkedinPartnerId: '' }
  }
}

export async function saveAnalyticsSettings(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<{ gaMeasurementId: string; linkedinPartnerId: string }>> {
  await ensureCmsSeeded(db)
  const parsed = parseAnalyticsSettings(raw)
  if (!parsed.ok) return parsed
  await db.batch([
    db
      .prepare(
        `INSERT INTO cms_settings (key, value, updated_at) VALUES ('ga_measurement_id', ?, ${NOW_SQL})
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(parsed.value.gaMeasurementId),
    db
      .prepare(
        `INSERT INTO cms_settings (key, value, updated_at) VALUES ('linkedin_partner_id', ?, ${NOW_SQL})
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(parsed.value.linkedinPartnerId),
  ])
  return { ok: true, item: parsed.value }
}

export async function getCounts(db: D1Database): Promise<CmsCounts> {
  await ensureCmsSeeded(db)
  const [bannerC, datesC, partnersC, teamC, editionsC, studiesC, blogC, mediaC, settings] =
    await Promise.all([
      db
        .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(enabled = 1), 0) AS active FROM cms_banner_items')
        .first(),
      db
        .prepare(
          'SELECT COUNT(*) AS total, COALESCE(SUM(applications_open = 1), 0) AS open FROM cms_program_dates',
        )
        .first(),
      db
        .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(visible = 1), 0) AS visible FROM cms_partners')
        .first(),
      db
        .prepare(
          'SELECT COUNT(*) AS total, COALESCE(SUM(visible = 1), 0) AS visible FROM cms_team_members',
        )
        .first(),
      db
        .prepare(
          'SELECT COUNT(*) AS total, COALESCE(SUM(published = 1), 0) AS published FROM cms_newsletter_editions',
        )
        .first(),
      db
        .prepare(
          'SELECT COUNT(*) AS total, COALESCE(SUM(published = 1), 0) AS published FROM cms_case_studies',
        )
        .first(),
      db
        .prepare(
          'SELECT COUNT(*) AS total, COALESCE(SUM(published = 1), 0) AS published FROM cms_blog_posts',
        )
        .first(),
      db.prepare('SELECT COUNT(*) AS total FROM cms_media').first(),
      getSiteSettings(db),
    ])

  return {
    banner: { total: num(bannerC?.total), active: num(bannerC?.active) },
    dates: { total: num(datesC?.total), open: num(datesC?.open) },
    partners: { total: num(partnersC?.total), visible: num(partnersC?.visible) },
    team: { total: num(teamC?.total), visible: num(teamC?.visible) },
    editions: { total: num(editionsC?.total), published: num(editionsC?.published) },
    caseStudies: { total: num(studiesC?.total), published: num(studiesC?.published) },
    blog: { total: num(blogC?.total), published: num(blogC?.published) },
    media: num(mediaC?.total) + STATIC_SITE_MEDIA.length,
    blogLive: settings.blogLive,
  }
}

async function reorderTable(
  db: D1Database,
  table:
    | 'cms_banner_items'
    | 'cms_partners'
    | 'cms_team_members'
    | 'cms_newsletter_editions'
    | 'cms_case_studies'
    | 'cms_blog_posts',
  ids: Array<number>,
): Promise<{ ok: true }> {
  await ensureCmsSeeded(db)
  if (ids.length === 0) return { ok: true }
  const statements = ids.map((id, index) =>
    db
      .prepare(`UPDATE ${table} SET sort_order = ?, updated_at = ${NOW_SQL} WHERE id = ?`)
      .bind(index, id),
  )
  await db.batch(statements)
  return { ok: true }
}

// --- Banner items ---

export async function listBannerItems(db: D1Database): Promise<Array<CmsBannerItem>> {
  await ensureCmsSeeded(db)
  const { results } = await db
    .prepare('SELECT * FROM cms_banner_items ORDER BY sort_order ASC, id ASC')
    .all()
  return results.map(rowToBannerItem)
}

export async function saveBannerItem(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<CmsBannerItem>> {
  await ensureCmsSeeded(db)
  const parsed = parseBannerItemInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  if (v.id) {
    const res = await db
      .prepare(
        `UPDATE cms_banner_items
         SET text = ?, link_label = ?, link_url = ?, enabled = ?, sort_order = ?, updated_at = ${NOW_SQL}
         WHERE id = ?`,
      )
      .bind(v.text, v.linkLabel, v.linkUrl, v.enabled ? 1 : 0, v.sortOrder, v.id)
      .run()
    if (!res.meta.changes) {
      return { ok: false, errors: { _form: 'That banner item no longer exists.' } }
    }
    const row = await db.prepare('SELECT * FROM cms_banner_items WHERE id = ?').bind(v.id).first()
    return row
      ? { ok: true, item: rowToBannerItem(row) }
      : { ok: false, errors: { _form: 'That banner item no longer exists.' } }
  }

  const res = await db
    .prepare(
      `INSERT INTO cms_banner_items (text, link_label, link_url, enabled, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(v.text, v.linkLabel, v.linkUrl, v.enabled ? 1 : 0, v.sortOrder)
    .run()
  const newId = res.meta.last_row_id
  const row = newId
    ? await db.prepare('SELECT * FROM cms_banner_items WHERE id = ?').bind(newId).first()
    : await db.prepare('SELECT * FROM cms_banner_items ORDER BY id DESC LIMIT 1').first()
  return row
    ? { ok: true, item: rowToBannerItem(row) }
    : { ok: false, errors: { _form: 'Could not save banner item.' } }
}

export async function deleteBannerItem(db: D1Database, id: number): Promise<{ ok: boolean }> {
  await ensureCmsSeeded(db)
  const res = await db.prepare('DELETE FROM cms_banner_items WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}

export async function reorderBannerItems(db: D1Database, ids: Array<number>) {
  return reorderTable(db, 'cms_banner_items', ids)
}

// --- Program dates ---

export async function listProgramDates(db: D1Database): Promise<Array<CmsProgramDate>> {
  await ensureCmsSeeded(db)
  const { results } = await db.prepare('SELECT * FROM cms_program_dates ORDER BY id ASC').all()
  return results.map(rowToProgramDate)
}

export async function saveProgramDate(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<CmsProgramDate>> {
  await ensureCmsSeeded(db)
  const parsed = parseProgramDateInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  await db
    .prepare(
      `INSERT INTO cms_program_dates
         (program_key, program_name, cohort_label, deadline_date, hero_badge, glance_text,
          primary_cta_label, apply_url, applications_open, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ${NOW_SQL})
       ON CONFLICT(program_key) DO UPDATE SET
         program_name = excluded.program_name,
         cohort_label = excluded.cohort_label,
         deadline_date = excluded.deadline_date,
         hero_badge = excluded.hero_badge,
         glance_text = excluded.glance_text,
         primary_cta_label = excluded.primary_cta_label,
         apply_url = excluded.apply_url,
         applications_open = excluded.applications_open,
         updated_at = excluded.updated_at`,
    )
    .bind(
      v.programKey,
      v.programName,
      v.cohortLabel,
      v.deadlineDate,
      v.heroBadge,
      v.glanceText,
      v.primaryCtaLabel,
      v.applyUrl,
      v.applicationsOpen ? 1 : 0,
    )
    .run()

  const row = await db
    .prepare('SELECT * FROM cms_program_dates WHERE program_key = ?')
    .bind(v.programKey)
    .first()
  return row
    ? { ok: true, item: rowToProgramDate(row) }
    : { ok: false, errors: { _form: 'Could not save program dates.' } }
}

// --- Partners ---

export async function listPartners(db: D1Database): Promise<Array<CmsPartner>> {
  await ensureCmsSeeded(db)
  const { results } = await db
    .prepare('SELECT * FROM cms_partners ORDER BY sort_order ASC, id ASC')
    .all()
  return results.map(rowToPartner)
}

export async function savePartner(db: D1Database, raw: unknown): Promise<SaveResult<CmsPartner>> {
  await ensureCmsSeeded(db)
  const parsed = parsePartnerInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  if (v.id) {
    const res = await db
      .prepare(
        `UPDATE cms_partners
         SET name = ?, kind = ?, logo_url = ?, sort_order = ?, visible = ?, updated_at = ${NOW_SQL}
         WHERE id = ?`,
      )
      .bind(v.name, v.kind, v.logoUrl, v.sortOrder, v.visible ? 1 : 0, v.id)
      .run()
    if (!res.meta.changes) {
      return { ok: false, errors: { _form: 'That partner no longer exists.' } }
    }
    const row = await db.prepare('SELECT * FROM cms_partners WHERE id = ?').bind(v.id).first()
    return row
      ? { ok: true, item: rowToPartner(row) }
      : { ok: false, errors: { _form: 'That partner no longer exists.' } }
  }

  const res = await db
    .prepare(
      `INSERT INTO cms_partners (name, kind, logo_url, sort_order, visible)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(v.name, v.kind, v.logoUrl, v.sortOrder, v.visible ? 1 : 0)
    .run()
  const newId = res.meta.last_row_id
  const row = newId
    ? await db.prepare('SELECT * FROM cms_partners WHERE id = ?').bind(newId).first()
    : await db.prepare('SELECT * FROM cms_partners ORDER BY id DESC LIMIT 1').first()
  return row
    ? { ok: true, item: rowToPartner(row) }
    : { ok: false, errors: { _form: 'Could not save partner.' } }
}

export async function deletePartner(db: D1Database, id: number): Promise<{ ok: boolean }> {
  await ensureCmsSeeded(db)
  const res = await db.prepare('DELETE FROM cms_partners WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}

export async function reorderPartners(db: D1Database, ids: Array<number>) {
  return reorderTable(db, 'cms_partners', ids)
}

// --- Team members ---

export async function listTeamMembers(db: D1Database): Promise<Array<CmsTeamMember>> {
  await ensureCmsSeeded(db)
  const { results } = await db
    .prepare('SELECT * FROM cms_team_members ORDER BY sort_order ASC, id ASC')
    .all()
  return results.map(rowToTeamMember)
}

export async function saveTeamMember(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<CmsTeamMember>> {
  await ensureCmsSeeded(db)
  const parsed = parseTeamMemberInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  if (v.id) {
    const res = await db
      .prepare(
        `UPDATE cms_team_members
         SET name = ?, role = ?, bio = ?, photo_url = ?, photo_position = ?, tone = ?,
             sort_order = ?, visible = ?, updated_at = ${NOW_SQL}
         WHERE id = ?`,
      )
      .bind(
        v.name,
        v.role,
        v.bio,
        v.photoUrl,
        v.photoPosition,
        v.tone,
        v.sortOrder,
        v.visible ? 1 : 0,
        v.id,
      )
      .run()
    if (!res.meta.changes) {
      return { ok: false, errors: { _form: 'That team member no longer exists.' } }
    }
    const row = await db.prepare('SELECT * FROM cms_team_members WHERE id = ?').bind(v.id).first()
    return row
      ? { ok: true, item: rowToTeamMember(row) }
      : { ok: false, errors: { _form: 'That team member no longer exists.' } }
  }

  const res = await db
    .prepare(
      `INSERT INTO cms_team_members (name, role, bio, photo_url, photo_position, tone, sort_order, visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      v.name,
      v.role,
      v.bio,
      v.photoUrl,
      v.photoPosition,
      v.tone,
      v.sortOrder,
      v.visible ? 1 : 0,
    )
    .run()
  const newId = res.meta.last_row_id
  const row = newId
    ? await db.prepare('SELECT * FROM cms_team_members WHERE id = ?').bind(newId).first()
    : await db.prepare('SELECT * FROM cms_team_members ORDER BY id DESC LIMIT 1').first()
  return row
    ? { ok: true, item: rowToTeamMember(row) }
    : { ok: false, errors: { _form: 'Could not save team member.' } }
}

export async function deleteTeamMember(db: D1Database, id: number): Promise<{ ok: boolean }> {
  await ensureCmsSeeded(db)
  const res = await db.prepare('DELETE FROM cms_team_members WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}

export async function reorderTeamMembers(db: D1Database, ids: Array<number>) {
  return reorderTable(db, 'cms_team_members', ids)
}

// --- Newsletter editions ---

export async function listEditions(db: D1Database): Promise<Array<CmsNewsletterEdition>> {
  await ensureCmsSeeded(db)
  const { results } = await db
    .prepare('SELECT * FROM cms_newsletter_editions ORDER BY sort_order ASC, id ASC')
    .all()
  return results.map(rowToEdition)
}

export async function saveEdition(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<CmsNewsletterEdition>> {
  await ensureCmsSeeded(db)
  const parsed = parseEditionInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  try {
    if (v.id) {
      const res = await db
        .prepare(
          `UPDATE cms_newsletter_editions
           SET edition_key = ?, month = ?, headline = ?, lead = ?, excerpt = ?,
               cover_url = ?, cover_alt = ?, cover_width = ?, cover_height = ?,
               button_bg = ?, button_fg = ?, image_side = ?,
               archive_nonprofit_url = ?, archive_funder_url = ?,
               published = ?, sort_order = ?, updated_at = ${NOW_SQL}
           WHERE id = ?`,
        )
        .bind(
          v.editionKey,
          v.month,
          v.headline,
          v.lead,
          v.excerpt,
          v.coverUrl,
          v.coverAlt,
          v.coverWidth,
          v.coverHeight,
          v.buttonBg,
          v.buttonFg,
          v.imageSide,
          v.archiveNonprofitUrl,
          v.archiveFunderUrl,
          v.published ? 1 : 0,
          v.sortOrder,
          v.id,
        )
        .run()
      if (!res.meta.changes) {
        return { ok: false, errors: { _form: 'That newsletter edition no longer exists.' } }
      }
      const row = await db
        .prepare('SELECT * FROM cms_newsletter_editions WHERE id = ?')
        .bind(v.id)
        .first()
      return row
        ? { ok: true, item: rowToEdition(row) }
        : { ok: false, errors: { _form: 'That newsletter edition no longer exists.' } }
    }

    const res = await db
      .prepare(
        `INSERT INTO cms_newsletter_editions
           (edition_key, month, headline, lead, excerpt, cover_url, cover_alt, cover_width, cover_height,
            button_bg, button_fg, image_side, archive_nonprofit_url, archive_funder_url, published, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        v.editionKey,
        v.month,
        v.headline,
        v.lead,
        v.excerpt,
        v.coverUrl,
        v.coverAlt,
        v.coverWidth,
        v.coverHeight,
        v.buttonBg,
        v.buttonFg,
        v.imageSide,
        v.archiveNonprofitUrl,
        v.archiveFunderUrl,
        v.published ? 1 : 0,
        v.sortOrder,
      )
      .run()
    const newId = res.meta.last_row_id
    const row = newId
      ? await db.prepare('SELECT * FROM cms_newsletter_editions WHERE id = ?').bind(newId).first()
      : await db
          .prepare('SELECT * FROM cms_newsletter_editions WHERE edition_key = ?')
          .bind(v.editionKey)
          .first()
    return row
      ? { ok: true, item: rowToEdition(row) }
      : { ok: false, errors: { _form: 'Could not save newsletter edition.' } }
  } catch (error) {
    if (isUniqueError(error)) {
      return { ok: false, errors: { editionKey: 'Another edition already uses this key.' } }
    }
    throw error
  }
}

export async function deleteEdition(db: D1Database, id: number): Promise<{ ok: boolean }> {
  await ensureCmsSeeded(db)
  const res = await db.prepare('DELETE FROM cms_newsletter_editions WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}

export async function reorderEditions(db: D1Database, ids: Array<number>) {
  return reorderTable(db, 'cms_newsletter_editions', ids)
}

// --- Case studies ---

export async function listCaseStudies(db: D1Database): Promise<Array<CmsCaseStudy>> {
  await ensureCmsSeeded(db)
  const { results } = await db
    .prepare('SELECT * FROM cms_case_studies ORDER BY sort_order ASC, id ASC')
    .all()
  return results.map(rowToCaseStudy)
}

export async function getCaseStudyById(db: D1Database, id: number): Promise<CmsCaseStudy | null> {
  await ensureCmsSeeded(db)
  const row = await db.prepare('SELECT * FROM cms_case_studies WHERE id = ?').bind(id).first()
  return row ? rowToCaseStudy(row) : null
}

export async function saveCaseStudy(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<CmsCaseStudy>> {
  await ensureCmsSeeded(db)
  const parsed = parseCaseStudyInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  try {
    if (v.id) {
      const res = await db
        .prepare(
          `UPDATE cms_case_studies
           SET slug = ?, org = ?, audience = ?, service = ?, sector_tags_json = ?, read_time = ?,
               headline_lead = ?, headline_em = ?, intro = ?, card_json = ?, hero_json = ?,
               background_json = ?, steps_json = ?, outcomes_json = ?, reinforced_json = ?,
               testimonial_json = ?, featured_on_home = ?, published = ?, sort_order = ?,
               updated_at = ${NOW_SQL}
           WHERE id = ?`,
        )
        .bind(
          v.slug,
          v.org,
          v.audience,
          v.service,
          JSON.stringify(v.sectorTags),
          v.readTime,
          v.headlineLead,
          v.headlineEm,
          v.intro,
          JSON.stringify(v.card),
          JSON.stringify(v.hero),
          JSON.stringify(v.background),
          JSON.stringify(v.steps),
          JSON.stringify(v.outcomes),
          JSON.stringify(v.reinforced),
          v.testimonial ? JSON.stringify(v.testimonial) : null,
          v.featuredOnHome ? 1 : 0,
          v.published ? 1 : 0,
          v.sortOrder,
          v.id,
        )
        .run()
      if (!res.meta.changes) {
        return { ok: false, errors: { _form: 'That case study no longer exists.' } }
      }
      const item = await getCaseStudyById(db, v.id)
      return item
        ? { ok: true, item }
        : { ok: false, errors: { _form: 'That case study no longer exists.' } }
    }

    const res = await db
      .prepare(
        `INSERT INTO cms_case_studies
           (slug, org, audience, service, sector_tags_json, read_time, headline_lead, headline_em, intro,
            card_json, hero_json, background_json, steps_json, outcomes_json, reinforced_json,
            testimonial_json, featured_on_home, published, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        v.slug,
        v.org,
        v.audience,
        v.service,
        JSON.stringify(v.sectorTags),
        v.readTime,
        v.headlineLead,
        v.headlineEm,
        v.intro,
        JSON.stringify(v.card),
        JSON.stringify(v.hero),
        JSON.stringify(v.background),
        JSON.stringify(v.steps),
        JSON.stringify(v.outcomes),
        JSON.stringify(v.reinforced),
        v.testimonial ? JSON.stringify(v.testimonial) : null,
        v.featuredOnHome ? 1 : 0,
        v.published ? 1 : 0,
        v.sortOrder,
      )
      .run()
    const newId = res.meta.last_row_id
    const row = newId
      ? await db.prepare('SELECT * FROM cms_case_studies WHERE id = ?').bind(newId).first()
      : await db.prepare('SELECT * FROM cms_case_studies WHERE slug = ?').bind(v.slug).first()
    return row
      ? { ok: true, item: rowToCaseStudy(row) }
      : { ok: false, errors: { _form: 'Could not save case study.' } }
  } catch (error) {
    if (isUniqueError(error)) {
      return { ok: false, errors: { slug: 'Another case study already uses this URL slug.' } }
    }
    throw error
  }
}

export async function deleteCaseStudy(db: D1Database, id: number): Promise<{ ok: boolean }> {
  await ensureCmsSeeded(db)
  const res = await db.prepare('DELETE FROM cms_case_studies WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}

export async function reorderCaseStudies(db: D1Database, ids: Array<number>) {
  return reorderTable(db, 'cms_case_studies', ids)
}

// --- Blog posts ---

export async function listBlogPosts(db: D1Database): Promise<Array<CmsBlogPost>> {
  await ensureCmsSeeded(db)
  const { results } = await db
    .prepare('SELECT * FROM cms_blog_posts ORDER BY sort_order ASC, id ASC')
    .all()
  return results.map(rowToBlogPost)
}

/** Every post and case study a blog post can point to, drafts included, as ready-made cards. */
export async function listRelatedOptions(db: D1Database): Promise<Array<RelatedPost & { href: string; draft: boolean }>> {
  const [posts, studies] = await Promise.all([listBlogPosts(db), listCaseStudies(db)])
  return [
    ...posts.map((post) => ({ ...blogPostCard(blogPostToPublic(post)), href: blogPostHref(post.slug), draft: !post.published })),
    ...studies.map((study) => ({ ...caseStudyCard(caseStudyToPublic(study)), href: caseStudyHref(study.slug), draft: !study.published })),
  ]
}

export async function getBlogPostById(db: D1Database, id: number): Promise<CmsBlogPost | null> {
  await ensureCmsSeeded(db)
  const row = await db.prepare('SELECT * FROM cms_blog_posts WHERE id = ?').bind(id).first()
  return row ? rowToBlogPost(row) : null
}

export async function saveBlogPost(
  db: D1Database,
  raw: unknown,
): Promise<SaveResult<CmsBlogPost>> {
  await ensureCmsSeeded(db)
  const parsed = parseBlogPostInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value

  try {
    if (v.id) {
      const res = await db
        .prepare(
          `UPDATE cms_blog_posts
           SET slug = ?, title = ?, standfirst = ?, category_label = ?, category_tone = ?,
               status_label = ?, read_time = ?, meta_title = ?, meta_description = ?,
               author_json = ?, hero_json = ?, body_json = ?, related_json = ?,
               published = ?, sort_order = ?, updated_at = ${NOW_SQL}
           WHERE id = ?`,
        )
        .bind(
          v.slug,
          v.title,
          v.standfirst,
          v.categoryLabel,
          v.categoryTone,
          v.statusLabel,
          v.readTime,
          v.metaTitle,
          v.metaDescription,
          JSON.stringify(v.author),
          JSON.stringify(v.hero),
          JSON.stringify(v.body),
          JSON.stringify(v.related),
          v.published ? 1 : 0,
          v.sortOrder,
          v.id,
        )
        .run()
      if (!res.meta.changes) {
        return { ok: false, errors: { _form: 'That blog post no longer exists.' } }
      }
      const item = await getBlogPostById(db, v.id)
      return item
        ? { ok: true, item }
        : { ok: false, errors: { _form: 'That blog post no longer exists.' } }
    }

    const res = await db
      .prepare(
        `INSERT INTO cms_blog_posts
           (slug, title, standfirst, category_label, category_tone, status_label, read_time,
            meta_title, meta_description, author_json, hero_json, body_json, related_json,
            published, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        v.slug,
        v.title,
        v.standfirst,
        v.categoryLabel,
        v.categoryTone,
        v.statusLabel,
        v.readTime,
        v.metaTitle,
        v.metaDescription,
        JSON.stringify(v.author),
        JSON.stringify(v.hero),
        JSON.stringify(v.body),
        JSON.stringify(v.related),
        v.published ? 1 : 0,
        v.sortOrder,
      )
      .run()
    const newId = res.meta.last_row_id
    const row = newId
      ? await db.prepare('SELECT * FROM cms_blog_posts WHERE id = ?').bind(newId).first()
      : await db.prepare('SELECT * FROM cms_blog_posts WHERE slug = ?').bind(v.slug).first()
    return row
      ? { ok: true, item: rowToBlogPost(row) }
      : { ok: false, errors: { _form: 'Could not save blog post.' } }
  } catch (error) {
    if (isUniqueError(error)) {
      return { ok: false, errors: { slug: 'Another blog post already uses this URL slug.' } }
    }
    throw error
  }
}

export async function deleteBlogPost(db: D1Database, id: number): Promise<{ ok: boolean }> {
  await ensureCmsSeeded(db)
  const res = await db.prepare('DELETE FROM cms_blog_posts WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}

export async function reorderBlogPosts(db: D1Database, ids: Array<number>) {
  return reorderTable(db, 'cms_blog_posts', ids)
}

// --- Media ---

export async function listMedia(db: D1Database): Promise<Array<CmsMediaItem>> {
  const { results } = await db
    .prepare(
      'SELECT id, filename, content_type, size_bytes, created_at FROM cms_media ORDER BY created_at DESC LIMIT 200',
    )
    .all()
  const uploaded = results.map(rowToMediaItem)
  const seenUrls = new Set(uploaded.map((item) => item.url))
  const builtIn = STATIC_SITE_MEDIA.filter((item) => !seenUrls.has(item.url))
  return [...uploaded, ...builtIn]
}

export async function saveMedia(
  db: D1Database,
  media: {
    id: string
    filename: string
    contentType: string
    sizeBytes: number
    dataBase64: string
  },
): Promise<CmsMediaItem> {
  await db
    .prepare(
      `INSERT INTO cms_media (id, filename, content_type, size_bytes, data_base64)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(media.id, media.filename, media.contentType, media.sizeBytes, media.dataBase64)
    .run()
  const row = await db
    .prepare('SELECT id, filename, content_type, size_bytes, created_at FROM cms_media WHERE id = ?')
    .bind(media.id)
    .first()
  return row
    ? rowToMediaItem(row)
    : {
        id: media.id,
        filename: media.filename,
        contentType: media.contentType,
        sizeBytes: media.sizeBytes,
        url: `/api/media/${media.id}`,
        source: 'upload',
        createdAt: new Date().toISOString(),
      }
}

export async function getMedia(
  db: D1Database,
  id: string,
): Promise<{
  id: string
  filename: string
  contentType: string
  sizeBytes: number
  dataBase64: string
} | null> {
  const row = await db
    .prepare('SELECT id, filename, content_type, size_bytes, data_base64 FROM cms_media WHERE id = ?')
    .bind(id)
    .first()
  if (!row) return null
  return {
    id: str(row.id),
    filename: str(row.filename),
    contentType: str(row.content_type),
    sizeBytes: num(row.size_bytes),
    dataBase64: str(row.data_base64),
  }
}

export async function deleteMedia(db: D1Database, id: string): Promise<{ ok: boolean }> {
  const res = await db.prepare('DELETE FROM cms_media WHERE id = ?').bind(id).run()
  return { ok: res.meta.changes > 0 }
}
