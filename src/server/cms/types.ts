import type { Tone } from '@/components/design/tones'
import type { Article, ArticleBlock, RelatedPost } from '@/content/design/blog'
import type { Audience, CaseStudy, Sector } from '@/content/design/case-studies'

export const CMS_SECTION_IDS = [
  'banner',
  'dates',
  'partners',
  'team',
  'editions',
  'case-studies',
  'blog',
] as const

export type CmsSectionId = (typeof CMS_SECTION_IDS)[number]

export type CmsSectionMeta = {
  id: CmsSectionId
  label: string
  description: string
  route: string
}

export const CMS_SECTIONS: ReadonlyArray<CmsSectionMeta> = [
  {
    id: 'banner',
    label: 'Announcement banner',
    description: 'Top-of-site ticker and announcement links shown above the navigation bar.',
    route: '/admin/cms/banner',
  },
  {
    id: 'dates',
    label: 'Program dates',
    description: 'Cohort timelines, application deadlines, badges, and apply links for Kickstarter and Data Literacy.',
    route: '/admin/cms/dates',
  },
  {
    id: 'partners',
    label: 'Partner logos',
    description: 'Nonprofit, funder, and intermediary marks shown on the homepage and About page.',
    route: '/admin/cms/partners',
  },
  {
    id: 'team',
    label: 'Team members',
    description: 'Goalkeep team profiles, roles, bios, and portraits shown on the About page.',
    route: '/admin/cms/team',
  },
  {
    id: 'editions',
    label: 'Newsletter editions',
    description: 'Issues of The Keep-Up, including cover art, excerpts, and Mailchimp archive links.',
    route: '/admin/cms/editions',
  },
  {
    id: 'case-studies',
    label: 'Case studies',
    description: 'Partner impact stories with filter tags, approach steps, outcomes, and testimonials.',
    route: '/admin/cms/case-studies',
  },
  {
    id: 'blog',
    label: 'Blog posts',
    description: 'Long-form articles, structured content blocks, and the site-wide blog visibility toggle.',
    route: '/admin/cms/blog',
  },
]

export const EDITION_BUTTON_PRESETS = [
  { id: 'coral', label: 'Coral', bg: '#F08A78', fg: '#14131A' },
  { id: 'navy', label: 'Navy', bg: '#2F4A92', fg: '#FFFFFF' },
  { id: 'gold', label: 'Gold', bg: '#F2C80F', fg: '#1E3266' },
  { id: 'teal', label: 'Teal', bg: '#2F9C8F', fg: '#FFFFFF' },
] as const

/** The hero badge is built from the name and cohort so the three can never disagree. */
export const programBadge = (date: { programName: string; cohortLabel: string }) =>
  `${date.programName} · next cohort begins ${date.cohortLabel}`

export type PartnerKind = 'org' | 'funder'
export type EditionImageSide = 'left' | 'right'

export type CmsPartner = {
  id: number
  name: string
  kind: PartnerKind
  logoUrl: string
  sortOrder: number
  visible: boolean
  createdAt: string
  updatedAt: string
}

export type CmsTeamMember = {
  id: number
  name: string
  role: string
  bio: string
  photoUrl: string
  photoPosition: string
  tone: Tone
  sortOrder: number
  visible: boolean
  createdAt: string
  updatedAt: string
}

export type CmsBannerItem = {
  id: number
  text: string
  linkLabel: string
  linkUrl: string
  enabled: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type CmsProgramDate = {
  id: number
  programKey: string
  programName: string
  cohortLabel: string
  deadlineDate: string
  glanceText: string
  primaryCtaLabel: string
  applyUrl: string
  applicationsOpen: boolean
  updatedAt: string
}

export type CmsNewsletterEdition = {
  id: number
  editionKey: string
  month: string
  headline: string
  lead: string
  excerpt: string
  coverUrl: string
  coverAlt: string
  coverWidth: number
  coverHeight: number
  buttonBg: string
  buttonFg: string
  imageSide: EditionImageSide
  archiveNonprofitUrl: string
  archiveFunderUrl: string
  published: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type CmsCaseStudy = {
  id: number
  slug: string
  org: string
  audience: Audience
  service: string
  sectorTags: Array<Sector>
  readTime: number
  headlineLead: string
  headlineEm: string
  intro: string
  card: CaseStudy['card']
  hero: CaseStudy['hero']
  background: CaseStudy['background']
  steps: CaseStudy['steps']
  outcomes: CaseStudy['outcomes']
  reinforced: Array<string>
  testimonial?: CaseStudy['testimonial']
  featuredOnHome: boolean
  published: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type CmsBlogPost = {
  id: number
  slug: string
  title: string
  standfirst: string
  categoryLabel: string
  categoryTone: Tone
  statusLabel: string
  readTime: string
  metaTitle: string
  metaDescription: string
  author: Article['author']
  hero: Article['hero']
  body: Array<ArticleBlock>
  related: Array<RelatedPost>
  published: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type CmsSiteSettings = {
  blogLive: boolean
}

export type CmsMediaItem = {
  id: string
  filename: string
  contentType: string
  sizeBytes: number
  url: string
  createdAt: string
}

export type CmsCounts = {
  banner: { total: number; active: number }
  dates: { total: number; open: number }
  partners: { total: number; visible: number }
  team: { total: number; visible: number }
  editions: { total: number; published: number }
  caseStudies: { total: number; published: number }
  blog: { total: number; published: number }
  media: number
  blogLive: boolean
}

export type CmsSiteConfig = {
  bannerItems: Array<CmsBannerItem>
  blogLive: boolean
}

export type SaveResult<T> =
  | { ok: true; item: T }
  | { ok: false; errors: Record<string, string> }

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: Record<string, string> }

export type CmsPartnerInput = {
  id?: number
  name: string
  kind: PartnerKind
  logoUrl: string
  sortOrder: number
  visible: boolean
}

export type CmsTeamMemberInput = {
  id?: number
  name: string
  role: string
  bio: string
  photoUrl: string
  photoPosition: string
  tone: Tone
  sortOrder: number
  visible: boolean
}

export type CmsBannerItemInput = {
  id?: number
  text: string
  linkLabel: string
  linkUrl: string
  enabled: boolean
  sortOrder: number
}

export type CmsProgramDateInput = {
  programKey: string
  programName: string
  cohortLabel: string
  deadlineDate: string
  glanceText: string
  primaryCtaLabel: string
  applyUrl: string
  applicationsOpen: boolean
}

export type CmsNewsletterEditionInput = {
  id?: number
  editionKey: string
  month: string
  headline: string
  lead: string
  excerpt: string
  coverUrl: string
  coverAlt: string
  coverWidth: number
  coverHeight: number
  buttonBg: string
  buttonFg: string
  imageSide: EditionImageSide
  archiveNonprofitUrl: string
  archiveFunderUrl: string
  published: boolean
  sortOrder: number
}

export type CmsCaseStudyInput = {
  id?: number
  slug: string
  org: string
  audience: Audience
  service: string
  sectorTags: Array<Sector>
  readTime: number
  headlineLead: string
  headlineEm: string
  intro: string
  card: CaseStudy['card']
  hero: CaseStudy['hero']
  background: CaseStudy['background']
  steps: CaseStudy['steps']
  outcomes: CaseStudy['outcomes']
  reinforced: Array<string>
  testimonial?: CaseStudy['testimonial']
  featuredOnHome: boolean
  published: boolean
  sortOrder: number
}

export type CmsBlogPostInput = {
  id?: number
  slug: string
  title: string
  standfirst: string
  categoryLabel: string
  categoryTone: Tone
  statusLabel: string
  readTime: string
  metaTitle: string
  metaDescription: string
  author: Article['author']
  hero: Article['hero']
  body: Array<ArticleBlock>
  related: Array<RelatedPost>
  published: boolean
  sortOrder: number
}
