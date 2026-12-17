import type { Tone } from '@/components/design/tones'
import type { Article, ArticleBlock, Definition, RelatedPost } from '@/content/design/blog'
import type {
  ApproachStep,
  Audience,
  Bullet,
  CaseStudy,
  OutcomeCard,
  Photo,
  Sector,
  Testimonial,
} from '@/content/design/case-studies'
import { sectors } from '@/content/design/case-studies'
import type {
  CmsBannerItemInput,
  CmsBlogPostInput,
  CmsCaseStudyInput,
  CmsNewsletterEditionInput,
  CmsPartnerInput,
  CmsProgramDateInput,
  CmsTeamMemberInput,
  EditionImageSide,
  ParseResult,
  PartnerKind,
} from './types'

const TONES: ReadonlySet<string> = new Set(['gold', 'blue', 'teal', 'coral'])
const OUTCOME_TONES: ReadonlySet<string> = new Set(['gold', 'blue', 'teal'])
const AUDIENCES: ReadonlySet<string> = new Set(['np', 'fund', 'eco'])
const PARTNER_KINDS: ReadonlySet<string> = new Set(['org', 'funder'])
const IMAGE_SIDES: ReadonlySet<string> = new Set(['left', 'right'])
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const PHOTO_POSITION = /^[0-9a-zA-Z%.\s-]+$/
const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const ALLOWED_MEDIA_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
] as const

export type AllowedMediaType = (typeof ALLOWED_MEDIA_TYPES)[number]

const ALLOWED_MEDIA_SET: ReadonlySet<string> = new Set(ALLOWED_MEDIA_TYPES)
export const MAX_MEDIA_BYTES = 650_000

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isTone = (value: unknown): value is Tone => typeof value === 'string' && TONES.has(value)
const isOutcomeTone = (value: unknown): value is Exclude<Tone, 'coral'> =>
  typeof value === 'string' && OUTCOME_TONES.has(value)
const isAudience = (value: unknown): value is Audience =>
  typeof value === 'string' && AUDIENCES.has(value)
const isPartnerKind = (value: unknown): value is PartnerKind =>
  typeof value === 'string' && PARTNER_KINDS.has(value)
const isImageSide = (value: unknown): value is EditionImageSide =>
  typeof value === 'string' && IMAGE_SIDES.has(value)

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readOptionalId(value: unknown, errors: Record<string, string>): number | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const num = Number(value)
  if (!Number.isInteger(num) || num < 1) {
    errors.id = 'Invalid record ID.'
    return undefined
  }
  return num
}

function readInt(value: unknown, fallback: number, min: number, max: number): number {
  if (value === undefined || value === null || value === '') return fallback
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(num)))
}

function readBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1' || value === 'true') return true
  if (value === 0 || value === '0' || value === 'false') return false
  return fallback
}

function requireText(
  raw: unknown,
  field: string,
  label: string,
  max: number,
  errors: Record<string, string>,
): string {
  const value = readString(raw)
  if (!value) {
    errors[field] = `${label} is required.`
    return ''
  }
  if (value.length > max) {
    errors[field] = `${label} can be at most ${max} characters.`
    return value.slice(0, max)
  }
  return value
}

function optionalText(
  raw: unknown,
  field: string,
  label: string,
  max: number,
  errors: Record<string, string>,
): string {
  const value = readString(raw)
  if (value.length > max) {
    errors[field] = `${label} can be at most ${max} characters.`
    return value.slice(0, max)
  }
  return value
}

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

/**
 * Accepts relative root paths (`/foo`), `https://` and `http://` URLs,
 * and `#fragment` links when `allowHash` is true. Rejects protocol-relative
 * `//...`, `javascript:`, `data:`, control characters, and whitespace.
 */
export function isSafeUrl(url: string, allowHash = false): boolean {
  const trimmed = url.trim()
  if (!trimmed) return false
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) return false
  if (allowHash && trimmed.startsWith('#')) {
    return trimmed.length > 1 && /^#[A-Za-z0-9._:/?=&%-]+$/.test(trimmed)
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.startsWith('/\\')
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);?/g, (_, hex: string) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const code = parseInt(dec, 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function extractHref(attrs: string): string | null {
  const attrPattern =
    /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let match: RegExpExecArray | null
  while ((match = attrPattern.exec(attrs)) !== null) {
    if (match[1].toLowerCase() === 'href') {
      const groups: Array<string | undefined> = match
      return groups[2] ?? groups[3] ?? groups[4] ?? null
    }
  }
  return null
}

/**
 * Allows only `<em>`, `</em>`, `<strong>`, `</strong>`, `<br>`, `<br/>`,
 * `<a href="...">`, and `</a>`. Strips all other tags, attributes, event
 * handlers, `<script>`/`<style>` blocks, and unsafe `href` protocols.
 */
export function sanitizeInlineHtml(input: string): string {
  const withoutDangerousBlocks = input
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')

  let openLinks = 0
  const result = withoutDangerousBlocks.replace(/<[^>]*>/g, (tag) => {
    const emOpen = /^<\s*em(?:\s[^>]*)?>$/i.test(tag)
    if (emOpen) return '<em>'
    if (/^<\s*\/\s*em\s*>$/i.test(tag)) return '</em>'

    const strongOpen = /^<\s*strong(?:\s[^>]*)?>$/i.test(tag)
    if (strongOpen) return '<strong>'
    if (/^<\s*\/\s*strong\s*>$/i.test(tag)) return '</strong>'

    if (/^<\s*br(?:\s[^>]*)?\/?\s*>$/i.test(tag)) return '<br>'

    if (/^<\s*\/\s*a\s*>$/i.test(tag)) {
      if (openLinks > 0) {
        openLinks -= 1
        return '</a>'
      }
      return ''
    }

    const linkMatch = /^<\s*a\b([^>]*)>$/i.exec(tag)
    if (linkMatch) {
      const rawHref = extractHref(linkMatch[1])
      if (!rawHref) return ''
      const decoded = decodeHtmlEntities(rawHref).trim()
      if (!isSafeUrl(decoded, false)) return ''
      openLinks += 1
      return `<a href="${escapeAttr(decoded)}">`
    }

    return ''
  })

  // Strip any stray unclosed tag prefix like `<script` or `<img src=x`
  const cleaned = result.replace(/<\/?[a-zA-Z!][^>]*$/g, '')
  return openLinks > 0 ? cleaned + '</a>'.repeat(openLinks) : cleaned
}

function extractAttr(attrs: string, target: string): string | null {
  const attrPattern =
    /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let match: RegExpExecArray | null
  while ((match = attrPattern.exec(attrs)) !== null) {
    if (match[1].toLowerCase() === target) {
      const groups: Array<string | undefined> = match
      return groups[2] ?? groups[3] ?? groups[4] ?? null
    }
  }
  return null
}

const RICH_SIMPLE_TAGS = new Set([
  'p',
  'h2',
  'h3',
  'h4',
  'strong',
  'em',
  'u',
  's',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'figure',
  'figcaption',
])

const RICH_ALLOWED_DIV_CLASSES = new Set(['dc-blog-callout'])

/**
 * Sanitizes rich blog HTML produced by the Plate editor. Allows semantic
 * typography, lists, tables, callouts, figures/images, horizontal rules,
 * inline formatting, and safe links; strips scripts, styles, unknown tags,
 * event handlers, and unsafe URLs.
 */
export function sanitizeRichHtml(input: string): string {
  const withoutDangerousBlocks = input
    .replace(/<\s*(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')

  let openLinks = 0
  let openDivs = 0

  const result = withoutDangerousBlocks.replace(/<[^>]*>/g, (tag) => {
    if (/^<\s*br(?:\s[^>]*)?\/?\s*>$/i.test(tag)) return '<br>'
    if (/^<\s*hr(?:\s[^>]*)?\/?\s*>$/i.test(tag)) return '<hr>'

    const closeMatch = /^<\s*\/\s*([a-zA-Z0-9]+)\s*>$/i.exec(tag)
    if (closeMatch) {
      const name = closeMatch[1].toLowerCase()
      if (name === 'a') {
        if (openLinks > 0) {
          openLinks -= 1
          return '</a>'
        }
        return ''
      }
      if (name === 'div') {
        if (openDivs > 0) {
          openDivs -= 1
          return '</div>'
        }
        return ''
      }
      if (RICH_SIMPLE_TAGS.has(name)) return `</${name}>`
      return ''
    }

    const openMatch = /^<\s*([a-zA-Z0-9]+)(\s[^>]*)?\/?\s*>$/i.exec(tag)
    if (!openMatch) return ''
    const name = openMatch[1].toLowerCase()
    const attrs = (openMatch[2] as string | undefined) ?? ''

    if (name === 'a') {
      const rawHref = extractAttr(attrs, 'href')
      if (!rawHref) return ''
      const decoded = decodeHtmlEntities(rawHref).trim()
      if (!isSafeUrl(decoded, true)) return ''
      openLinks += 1
      const isExternal = /^https?:\/\//i.test(decoded)
      return isExternal
        ? `<a href="${escapeAttr(decoded)}" target="_blank" rel="noopener noreferrer">`
        : `<a href="${escapeAttr(decoded)}">`
    }

    if (name === 'img') {
      const rawSrc = extractAttr(attrs, 'src')
      if (!rawSrc) return ''
      const decodedSrc = decodeHtmlEntities(rawSrc).trim()
      if (!isSafeUrl(decodedSrc, false)) return ''
      const rawAlt = extractAttr(attrs, 'alt') ?? ''
      const decodedAlt = decodeHtmlEntities(rawAlt).trim().slice(0, 400)
      return `<img src="${escapeAttr(decodedSrc)}" alt="${escapeAttr(decodedAlt)}" loading="lazy">`
    }

    if (name === 'div') {
      const rawClass = extractAttr(attrs, 'class') ?? ''
      const allowed = rawClass
        .split(/\s+/)
        .filter((token) => RICH_ALLOWED_DIV_CLASSES.has(token))
      if (allowed.length === 0) return ''
      openDivs += 1
      return `<div class="${allowed.join(' ')}">`
    }

    if (name === 'th' || name === 'td') {
      const colspan = Number(extractAttr(attrs, 'colspan'))
      const rowspan = Number(extractAttr(attrs, 'rowspan'))
      const parts: Array<string> = []
      if (Number.isInteger(colspan) && colspan > 1 && colspan <= 20) {
        parts.push(`colspan="${colspan}"`)
      }
      if (Number.isInteger(rowspan) && rowspan > 1 && rowspan <= 50) {
        parts.push(`rowspan="${rowspan}"`)
      }
      return parts.length > 0 ? `<${name} ${parts.join(' ')}>` : `<${name}>`
    }

    if (RICH_SIMPLE_TAGS.has(name)) {
      return `<${name}>`
    }

    return ''
  })

  let cleaned = result.replace(/<\/?[a-zA-Z!][^>]*$/g, '')
  if (openLinks > 0) cleaned += '</a>'.repeat(openLinks)
  if (openDivs > 0) cleaned += '</div>'.repeat(openDivs)
  return cleaned
}

export function parseNotificationEmail(raw: unknown): ParseResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, errors: { notificationEmail: 'Enter a valid email address.' } }
  }
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, value: '' }
  if (trimmed.length > 500) {
    return {
      ok: false,
      errors: { notificationEmail: 'Notification email list can be at most 500 characters.' },
    }
  }
  const parts = trimmed
    .split(/[,;\n]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
  if (parts.length === 0) return { ok: true, value: '' }
  if (parts.length > 10) {
    return {
      ok: false,
      errors: { notificationEmail: 'Add at most 10 notification email addresses.' },
    }
  }
  const invalid = parts.find((email) => !SIMPLE_EMAIL.test(email))
  if (invalid) {
    return {
      ok: false,
      errors: { notificationEmail: `“${invalid}” is not a valid email address.` },
    }
  }
  return { ok: true, value: [...new Set(parts)].join(', ') }
}

const GA_MEASUREMENT_ID = /^(?:G|GTM)-[A-Z0-9]{4,20}$/i
const LINKEDIN_PARTNER_ID = /^\d{4,15}$/

export function parseAnalyticsSettings(raw: unknown): ParseResult<{
  gaMeasurementId: string
  linkedinPartnerId: string
}> {
  if (!isRecord(raw)) {
    return { ok: false, errors: { _form: 'Invalid analytics settings payload.' } }
  }
  const errors: Record<string, string> = {}
  const gaMeasurementId = readString(raw.gaMeasurementId).toUpperCase()
  const linkedinPartnerId = readString(raw.linkedinPartnerId)

  if (gaMeasurementId && !GA_MEASUREMENT_ID.test(gaMeasurementId)) {
    errors.gaMeasurementId = 'Use a Google Tag ID such as G-XXXXXXXXXX or GTM-XXXXXXXX.'
  }
  if (linkedinPartnerId && !LINKEDIN_PARTNER_ID.test(linkedinPartnerId)) {
    errors.linkedinPartnerId = 'Enter the numeric LinkedIn Insight Tag Partner ID.'
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { gaMeasurementId, linkedinPartnerId } }
}

function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function validateMediaUpload(input: {
  filename: string
  contentType: string
  sizeBytes: number
}): ParseResult<{ filename: string; contentType: AllowedMediaType; sizeBytes: number }> {
  const errors: Record<string, string> = {}

  const rawName = typeof input.filename === 'string' ? input.filename : ''
  // eslint-disable-next-line no-control-regex
  const filename = rawName.replace(/[\\/]+/g, '_').replace(/[\u0000-\u001f\u007f]/g, '').trim()
  if (!filename) {
    errors.filename = 'Filename is required.'
  } else if (filename.length > 200) {
    errors.filename = 'Filename can be at most 200 characters.'
  }

  const normalizedType =
    typeof input.contentType === 'string'
      ? input.contentType.trim().toLowerCase().split(';')[0].trim()
      : ''
  if (!ALLOWED_MEDIA_SET.has(normalizedType)) {
    errors.contentType = 'Unsupported image format. Use PNG, JPEG, WebP, GIF, or SVG.'
  }

  const sizeBytes = Number(input.sizeBytes)
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
    errors.sizeBytes = 'File must not be empty.'
  } else if (sizeBytes > MAX_MEDIA_BYTES) {
    errors.sizeBytes = `File is too large. Maximum size is ${Math.floor(MAX_MEDIA_BYTES / 1000)} KB.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      filename,
      contentType: normalizedType as AllowedMediaType,
      sizeBytes,
    },
  }
}

export function parsePartnerInput(raw: unknown): ParseResult<CmsPartnerInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid partner payload.' } }
  const errors: Record<string, string> = {}

  const id = readOptionalId(raw.id, errors)
  const name = requireText(raw.name, 'name', 'Partner name', 160, errors)
  const kind = isPartnerKind(raw.kind) ? raw.kind : null
  if (!kind) errors.kind = 'Choose either Nonprofit or Funder.'

  const logoUrl = requireText(raw.logoUrl, 'logoUrl', 'Logo URL', 500, errors)
  if (logoUrl && !isSafeUrl(logoUrl)) {
    errors.logoUrl = 'Enter a valid image path or https:// URL.'
  }

  const sortOrder = readInt(raw.sortOrder, 0, 0, 10000)
  const visible = readBool(raw.visible, true)

  if (Object.keys(errors).length > 0 || !kind) return { ok: false, errors }
  return { ok: true, value: { id, name, kind, logoUrl, sortOrder, visible } }
}

export function parseTeamMemberInput(raw: unknown): ParseResult<CmsTeamMemberInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid team member payload.' } }
  const errors: Record<string, string> = {}

  const id = readOptionalId(raw.id, errors)
  const name = requireText(raw.name, 'name', 'Name', 120, errors)
  const role = requireText(raw.role, 'role', 'Role', 160, errors)
  const bio = requireText(raw.bio, 'bio', 'Bio', 2000, errors)
  const photoUrl = requireText(raw.photoUrl, 'photoUrl', 'Photo URL', 500, errors)
  if (photoUrl && !isSafeUrl(photoUrl)) {
    errors.photoUrl = 'Enter a valid photo path or https:// URL.'
  }

  const rawPosition = readString(raw.photoPosition) || '50% 30%'
  if (rawPosition.length > 40 || !PHOTO_POSITION.test(rawPosition)) {
    errors.photoPosition = 'Photo position must be a valid CSS position such as "50% 30%".'
  }

  const tone: Tone = isTone(raw.tone) ? raw.tone : 'gold'
  if (raw.tone !== undefined && !isTone(raw.tone)) {
    errors.tone = 'Choose gold, blue, teal, or coral.'
  }

  const sortOrder = readInt(raw.sortOrder, 0, 0, 10000)
  const visible = readBool(raw.visible, true)

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: { id, name, role, bio, photoUrl, photoPosition: rawPosition, tone, sortOrder, visible },
  }
}

export function parseBannerItemInput(raw: unknown): ParseResult<CmsBannerItemInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid banner payload.' } }
  const errors: Record<string, string> = {}

  const id = readOptionalId(raw.id, errors)
  const text = requireText(raw.text, 'text', 'Banner text', 240, errors)
  const linkLabel = optionalText(raw.linkLabel, 'linkLabel', 'Link label', 80, errors)
  const linkUrl = optionalText(raw.linkUrl, 'linkUrl', 'Link URL', 500, errors)

  if (linkLabel && !linkUrl) {
    errors.linkUrl = 'Add a link URL when a link label is set.'
  }
  if (linkUrl && !isSafeUrl(linkUrl, true)) {
    errors.linkUrl = 'Enter a valid relative path, #anchor, or https:// URL.'
  }

  const enabled = readBool(raw.enabled, true)
  const sortOrder = readInt(raw.sortOrder, 0, 0, 10000)

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { id, text, linkLabel, linkUrl, enabled, sortOrder } }
}

export function parseProgramDateInput(raw: unknown): ParseResult<CmsProgramDateInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid program date payload.' } }
  const errors: Record<string, string> = {}

  const programKey = slugify(readString(raw.programKey))
  if (!programKey) errors.programKey = 'Program key is required.'

  const programName = requireText(raw.programName, 'programName', 'Program name', 120, errors)
  const cohortLabel = requireText(raw.cohortLabel, 'cohortLabel', 'Cohort label', 160, errors)
  const deadlineDate = optionalText(raw.deadlineDate, 'deadlineDate', 'Deadline date', 40, errors)
  if (deadlineDate && !isValidIsoDate(deadlineDate)) {
    errors.deadlineDate = 'Use YYYY-MM-DD format for the deadline date.'
  }

  const heroBadge = optionalText(raw.heroBadge, 'heroBadge', 'Hero top line', 240, errors)

  const glanceText = requireText(raw.glanceText, 'glanceText', 'At-a-glance text', 240, errors)
  const primaryCtaLabel = requireText(
    raw.primaryCtaLabel,
    'primaryCtaLabel',
    'Primary button label',
    100,
    errors,
  )
  const applyUrl = requireText(raw.applyUrl, 'applyUrl', 'Apply URL', 500, errors)
  if (applyUrl && !isSafeUrl(applyUrl, true)) {
    errors.applyUrl = 'Enter a valid path, #contact anchor, or https:// URL.'
  }

  const applicationsOpen = readBool(raw.applicationsOpen, true)

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      programKey,
      programName,
      cohortLabel,
      deadlineDate,
      heroBadge,
      glanceText,
      primaryCtaLabel,
      applyUrl,
      applicationsOpen,
    },
  }
}

export function parseEditionInput(raw: unknown): ParseResult<CmsNewsletterEditionInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid newsletter edition payload.' } }
  const errors: Record<string, string> = {}

  const id = readOptionalId(raw.id, errors)
  const rawKey = readString(raw.editionKey) || readString(raw.month)
  const editionKey = slugify(rawKey)
  if (!editionKey) errors.editionKey = 'Edition key is required (e.g. 2026-11).'

  const month = requireText(raw.month, 'month', 'Month', 60, errors)
  const rawHeadline = requireText(raw.headline, 'headline', 'Headline', 300, errors)
  const headline = sanitizeInlineHtml(rawHeadline)
  if (rawHeadline && !headline.trim()) errors.headline = 'Headline cannot be empty.'

  const lead = requireText(raw.lead, 'lead', 'Lead paragraph', 2000, errors)
  const excerpt = requireText(raw.excerpt, 'excerpt', 'Excerpt', 3000, errors)

  const coverUrl = requireText(raw.coverUrl, 'coverUrl', 'Cover image URL', 500, errors)
  if (coverUrl && !isSafeUrl(coverUrl)) {
    errors.coverUrl = 'Enter a valid cover image path or https:// URL.'
  }
  const coverAlt = requireText(raw.coverAlt, 'coverAlt', 'Cover alt text', 400, errors)
  const coverWidth = readInt(raw.coverWidth, 1600, 100, 8000)
  const coverHeight = readInt(raw.coverHeight, 1073, 100, 8000)

  const buttonBg = readString(raw.buttonBg) || '#F08A78'
  if (!HEX_COLOR.test(buttonBg)) errors.buttonBg = 'Button background must be a 6-digit hex color.'

  const buttonFg = readString(raw.buttonFg) || '#14131A'
  if (!HEX_COLOR.test(buttonFg)) errors.buttonFg = 'Button text color must be a 6-digit hex color.'

  const imageSide: EditionImageSide = isImageSide(raw.imageSide) ? raw.imageSide : 'left'
  if (raw.imageSide !== undefined && !isImageSide(raw.imageSide)) {
    errors.imageSide = 'Image side must be left or right.'
  }

  const archiveNonprofitUrl = requireText(
    raw.archiveNonprofitUrl,
    'archiveNonprofitUrl',
    'Nonprofit archive URL',
    500,
    errors,
  )
  if (archiveNonprofitUrl && !isSafeUrl(archiveNonprofitUrl)) {
    errors.archiveNonprofitUrl = 'Enter a valid https:// Mailchimp archive URL.'
  }

  const archiveFunderUrl = requireText(
    raw.archiveFunderUrl,
    'archiveFunderUrl',
    'Funder archive URL',
    500,
    errors,
  )
  if (archiveFunderUrl && !isSafeUrl(archiveFunderUrl)) {
    errors.archiveFunderUrl = 'Enter a valid https:// Mailchimp archive URL.'
  }

  const published = readBool(raw.published, true)
  const sortOrder = readInt(raw.sortOrder, 0, 0, 10000)

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      id,
      editionKey,
      month,
      headline,
      lead,
      excerpt,
      coverUrl,
      coverAlt,
      coverWidth,
      coverHeight,
      buttonBg,
      buttonFg,
      imageSide,
      archiveNonprofitUrl,
      archiveFunderUrl,
      published,
      sortOrder,
    },
  }
}

function parsePhoto(
  raw: unknown,
  prefix: string,
  errors: Record<string, string>,
): Photo {
  if (!isRecord(raw)) {
    errors[prefix] = 'Photo details are required.'
    return { src: '', alt: '' }
  }
  const src = requireText(raw.src, `${prefix}.src`, 'Image URL', 500, errors)
  if (src && !isSafeUrl(src)) {
    errors[`${prefix}.src`] = 'Enter a valid image path or https:// URL.'
  }
  const alt = requireText(raw.alt, `${prefix}.alt`, 'Image alt text', 400, errors)
  const position = readString(raw.position)
  if (position && (position.length > 40 || !PHOTO_POSITION.test(position))) {
    errors[`${prefix}.position`] = 'Image position must be a valid CSS object-position.'
  }
  return position ? { src, alt, position } : { src, alt }
}

function parseCoverOrHero(
  raw: unknown,
  prefix: string,
  errors: Record<string, string>,
): CaseStudy['hero'] {
  if (!isRecord(raw)) {
    errors[prefix] = 'Media configuration is required.'
    return { kind: 'stat' }
  }
  if (raw.kind === 'stat') return { kind: 'stat' }
  if (raw.kind === 'photo') {
    const photo = parsePhoto(raw, prefix, errors)
    return { kind: 'photo', ...photo }
  }
  errors[prefix] = 'Kind must be "photo" or "stat".'
  return { kind: 'stat' }
}

export function parseCaseStudyInput(raw: unknown): ParseResult<CmsCaseStudyInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid case study payload.' } }
  const errors: Record<string, string> = {}

  const id = readOptionalId(raw.id, errors)
  const org = requireText(raw.org, 'org', 'Organisation name', 160, errors)
  const slug = slugify(readString(raw.slug) || org)
  if (!slug) errors.slug = 'URL slug is required.'

  const audience = isAudience(raw.audience) ? raw.audience : null
  if (!audience) errors.audience = 'Choose Nonprofit, Funder, or Ecosystem partner.'

  const service = requireText(raw.service, 'service', 'Service label', 160, errors)

  const rawTags = Array.isArray(raw.sectorTags) ? raw.sectorTags : []
  const sectorTags: Array<Sector> = []
  for (const entry of rawTags) {
    const text = typeof entry === 'string' ? entry.trim().replace(/\s+/g, ' ') : ''
    if (!text || text.length > 40) {
      errors.sectorTags = 'Each sector tag needs 1 to 40 characters.'
      continue
    }
    // A typed built-in label ("education") collapses to its code, so filters never split.
    const builtIn = Object.entries(sectors).find(
      ([code, { label }]) => code === text || label.toLowerCase() === text.toLowerCase(),
    )
    const tag = builtIn ? builtIn[0] : text
    if (!sectorTags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) sectorTags.push(tag)
  }
  if (sectorTags.length === 0) {
    errors.sectorTags = 'Select at least one sector tag.'
  }

  const readTime = readInt(raw.readTime, 4, 1, 60)
  const headlineLead = requireText(raw.headlineLead, 'headlineLead', 'Headline lead', 300, errors)
  const headlineEm = requireText(raw.headlineEm, 'headlineEm', 'Headline emphasis', 200, errors)
  const intro = requireText(raw.intro, 'intro', 'Introduction', 2500, errors)

  // Card
  let card: CaseStudy['card'] = {
    title: '',
    summary: '',
    stat: { value: '', label: '' },
    cover: { kind: 'stat' },
  }
  if (!isRecord(raw.card)) {
    errors.card = 'Card summary fields are required.'
  } else {
    const title = requireText(raw.card.title, 'card.title', 'Card title', 200, errors)
    const summary = requireText(raw.card.summary, 'card.summary', 'Card summary', 600, errors)
    const mobileSummary = optionalText(
      raw.card.mobileSummary,
      'card.mobileSummary',
      'Mobile summary',
      400,
      errors,
    )
    const statRaw = isRecord(raw.card.stat) ? raw.card.stat : {}
    const rawStatText = optionalText(
      statRaw.text,
      'card.stat.text',
      'Highlight stat line',
      400,
      errors,
    )
    const statText = rawStatText ? sanitizeInlineHtml(rawStatText) : ''
    let statValue = optionalText(statRaw.value, 'card.stat.value', 'Highlight stat value', 40, errors)
    let statLabel = optionalText(statRaw.label, 'card.stat.label', 'Highlight stat label', 200, errors)
    if (!statText) {
      if (!statValue) errors['card.stat.value'] = 'Highlight stat value is required.'
      if (!statLabel) errors['card.stat.label'] = 'Highlight stat label is required.'
      if (!statValue && !statLabel) {
        errors['card.stat.text'] = 'Highlight stat line is required.'
      }
    } else if (!statText.replace(/<[^>]*>/g, '').trim()) {
      errors['card.stat.text'] = 'Highlight stat line cannot be empty.'
    } else if (!statValue && !statLabel) {
      const plain = statText.replace(/<[^>]*>/g, '').trim()
      statValue = plain.slice(0, 40)
      statLabel = plain.slice(0, 200)
    }
    const cover = parseCoverOrHero(raw.card.cover, 'card.cover', errors)
    card = {
      title,
      summary,
      ...(mobileSummary ? { mobileSummary } : {}),
      stat: {
        value: statValue,
        label: statLabel,
        ...(statText ? { text: statText } : {}),
      },
      cover,
    }
  }

  const hero = parseCoverOrHero(raw.hero, 'hero', errors)

  // Background
  let background: CaseStudy['background'] = {
    aside: { kind: 'panel', quote: '' },
    paragraphs: [],
    points: [],
  }
  if (!isRecord(raw.background)) {
    errors.background = 'Background section is required.'
  } else {
    let aside: CaseStudy['background']['aside'] = { kind: 'panel', quote: '' }
    if (!isRecord(raw.background.aside)) {
      errors['background.aside'] = 'Background aside is required.'
    } else if (raw.background.aside.kind === 'panel') {
      const quote = requireText(
        raw.background.aside.quote,
        'background.aside.quote',
        'Pull quote',
        600,
        errors,
      )
      aside = { kind: 'panel', quote }
    } else if (raw.background.aside.kind === 'photo') {
      const photo = parsePhoto(raw.background.aside, 'background.aside', errors)
      const quote = requireText(
        raw.background.aside.quote,
        'background.aside.quote',
        'Pull quote',
        600,
        errors,
      )
      const darker = readBool(raw.background.aside.darker, false)
      aside = { kind: 'photo', ...photo, quote, ...(darker ? { darker: true } : {}) }
    } else {
      errors['background.aside'] = 'Aside kind must be "photo" or "panel".'
    }

    const paragraphs = Array.isArray(raw.background.paragraphs)
      ? raw.background.paragraphs.map(readString).filter(Boolean)
      : []
    if (paragraphs.length === 0) {
      errors['background.paragraphs'] = 'Add at least one background paragraph.'
    }

    const points: Array<Bullet> = []
    if (Array.isArray(raw.background.points)) {
      for (const [index, entry] of raw.background.points.entries()) {
        if (!isRecord(entry)) continue
        const text = requireText(
          entry.text,
          `background.points.${index}.text`,
          'Challenge point',
          1000,
          errors,
        )
        const lead = optionalText(
          entry.lead,
          `background.points.${index}.lead`,
          'Challenge lead-in',
          200,
          errors,
        )
        points.push(lead ? { lead, text } : { text })
      }
    }

    background = { aside, paragraphs, points }
  }

  // Approach steps
  const steps: Array<ApproachStep> = []
  if (Array.isArray(raw.steps)) {
    for (const [index, entry] of raw.steps.entries()) {
      if (!isRecord(entry)) {
        errors[`steps.${index}`] = 'Invalid approach step.'
        continue
      }
      const title = requireText(entry.title, `steps.${index}.title`, 'Step title', 200, errors)
      const body = requireText(entry.body, `steps.${index}.body`, 'Step description', 2500, errors)
      let image: ApproachStep['image'] = { kind: 'placeholder', label: '' }
      if (!isRecord(entry.image)) {
        errors[`steps.${index}.image`] = 'Step media is required.'
      } else if (entry.image.kind === 'placeholder') {
        const label = requireText(
          entry.image.label,
          `steps.${index}.image.label`,
          'Placeholder label',
          200,
          errors,
        )
        image = { kind: 'placeholder', label }
      } else if (entry.image.kind === 'photo') {
        const photo = parsePhoto(entry.image, `steps.${index}.image`, errors)
        image = { kind: 'photo', ...photo }
      } else {
        errors[`steps.${index}.image`] = 'Step image kind must be "photo" or "placeholder".'
      }
      steps.push({ title, body, image })
    }
  }
  if (steps.length === 0) {
    errors.steps = 'Add at least one approach step.'
  }

  // Outcomes
  let outcomes: CaseStudy['outcomes'] = { lead: '', cards: [] }
  if (!isRecord(raw.outcomes)) {
    errors.outcomes = 'Outcomes section is required.'
  } else {
    const lead = requireText(raw.outcomes.lead, 'outcomes.lead', 'Outcomes lead-in', 300, errors)
    const cards: Array<OutcomeCard> = []
    if (Array.isArray(raw.outcomes.cards)) {
      for (const [index, entry] of raw.outcomes.cards.entries()) {
        if (!isRecord(entry)) continue
        const tone = isOutcomeTone(entry.tone) ? entry.tone : 'blue'
        if (!isOutcomeTone(entry.tone)) {
          errors[`outcomes.cards.${index}.tone`] = 'Outcome card tone must be gold, blue, or teal.'
        }
        const title = requireText(
          entry.title,
          `outcomes.cards.${index}.title`,
          'Outcome card title',
          200,
          errors,
        )
        const items = Array.isArray(entry.items) ? entry.items.map(readString).filter(Boolean) : []
        if (items.length === 0) {
          errors[`outcomes.cards.${index}.items`] = 'Add at least one outcome bullet.'
        }
        cards.push({ tone, title, items })
      }
    }
    if (cards.length === 0) {
      errors['outcomes.cards'] = 'Add at least one outcome card.'
    }
    outcomes = { lead, cards }
  }

  // Reinforced learnings
  const reinforced = Array.isArray(raw.reinforced)
    ? raw.reinforced.map(readString).filter(Boolean)
    : []
  if (reinforced.length === 0) {
    errors.reinforced = 'Add at least one takeaway paragraph.'
  }

  // Optional testimonial
  let testimonial: Testimonial | undefined
  if (raw.testimonial !== undefined && raw.testimonial !== null) {
    if (!isRecord(raw.testimonial)) {
      errors.testimonial = 'Invalid testimonial.'
    } else {
      const quote = requireText(raw.testimonial.quote, 'testimonial.quote', 'Quote', 1500, errors)
      const name = requireText(raw.testimonial.name, 'testimonial.name', 'Person name', 120, errors)
      const role = requireText(raw.testimonial.role, 'testimonial.role', 'Person role', 160, errors)
      const photo = parsePhoto(raw.testimonial.photo, 'testimonial.photo', errors)
      const size = raw.testimonial.size === 23 ? 23 : 26
      const wide = readBool(raw.testimonial.wide, false)
      testimonial = { quote, name, role, photo, size, ...(wide ? { wide: true } : {}) }
    }
  }

  const featuredOnHome = readBool(raw.featuredOnHome, true)
  const published = readBool(raw.published, true)
  const sortOrder = readInt(raw.sortOrder, 0, 0, 10000)

  if (Object.keys(errors).length > 0 || !audience) return { ok: false, errors }
  return {
    ok: true,
    value: {
      id,
      slug,
      org,
      audience,
      service,
      sectorTags,
      readTime,
      headlineLead,
      headlineEm,
      intro,
      card,
      hero,
      background,
      steps,
      outcomes,
      reinforced,
      ...(testimonial ? { testimonial } : {}),
      featuredOnHome,
      published,
      sortOrder,
    },
  }
}

function parseArticleBlock(
  raw: unknown,
  index: number,
  errors: Record<string, string>,
): ArticleBlock | null {
  const prefix = `body.${index}`
  if (!isRecord(raw) || typeof raw.type !== 'string') {
    errors[prefix] = 'Invalid content block.'
    return null
  }

  switch (raw.type) {
    case 'paragraph': {
      const rawHtml = requireText(raw.html, `${prefix}.html`, 'Paragraph text', 8000, errors)
      const html = sanitizeInlineHtml(rawHtml)
      if (rawHtml && !html.trim()) errors[`${prefix}.html`] = 'Paragraph text cannot be empty.'
      return { type: 'paragraph', html }
    }
    case 'heading': {
      const text = requireText(raw.text, `${prefix}.text`, 'Heading', 240, errors)
      return { type: 'heading', text }
    }
    case 'quote': {
      const text = requireText(raw.text, `${prefix}.text`, 'Pull quote', 1500, errors)
      return { type: 'quote', text }
    }
    case 'callout': {
      const text = requireText(raw.text, `${prefix}.text`, 'Callout text', 1500, errors)
      return { type: 'callout', text }
    }
    case 'placeholder': {
      const label = requireText(raw.label, `${prefix}.label`, 'Placeholder label', 160, errors)
      const text = requireText(raw.text, `${prefix}.text`, 'Placeholder text', 1500, errors)
      return { type: 'placeholder', label, text }
    }
    case 'diagram': {
      if (raw.id !== 'extraction-circulation') {
        errors[`${prefix}.id`] = 'Unknown diagram ID.'
        return null
      }
      return { type: 'diagram', id: 'extraction-circulation' }
    }
    case 'definitions': {
      const items: Array<Definition> = []
      if (Array.isArray(raw.items)) {
        for (const [i, item] of raw.items.entries()) {
          if (!isRecord(item)) continue
          const label = requireText(item.label, `${prefix}.items.${i}.label`, 'Term', 120, errors)
          const text = requireText(item.text, `${prefix}.items.${i}.text`, 'Definition', 1000, errors)
          const tone: Tone = isTone(item.tone) ? item.tone : 'teal'
          if (!isTone(item.tone)) {
            errors[`${prefix}.items.${i}.tone`] = 'Definition tone must be gold, blue, teal, or coral.'
          }
          items.push({ label, text, tone })
        }
      }
      if (items.length === 0) errors[`${prefix}.items`] = 'Add at least one definition.'
      return { type: 'definitions', items }
    }
    case 'reading': {
      const label = requireText(raw.label, `${prefix}.label`, 'Section label', 120, errors)
      const items: Array<{ href: string; title: string; source: string }> = []
      if (Array.isArray(raw.items)) {
        for (const [i, item] of raw.items.entries()) {
          if (!isRecord(item)) continue
          const href = requireText(item.href, `${prefix}.items.${i}.href`, 'Link URL', 500, errors)
          if (href && !isSafeUrl(href)) {
            errors[`${prefix}.items.${i}.href`] = 'Enter a valid path or https:// URL.'
          }
          const title = requireText(item.title, `${prefix}.items.${i}.title`, 'Link title', 240, errors)
          const source = requireText(item.source, `${prefix}.items.${i}.source`, 'Source', 160, errors)
          items.push({ href, title, source })
        }
      }
      if (items.length === 0) errors[`${prefix}.items`] = 'Add at least one reading link.'
      return { type: 'reading', label, items }
    }
    case 'image': {
      const src = requireText(raw.src, `${prefix}.src`, 'Image URL', 500, errors)
      if (src && !isSafeUrl(src)) {
        errors[`${prefix}.src`] = 'Enter a valid image path or https:// URL.'
      }
      const alt = requireText(raw.alt, `${prefix}.alt`, 'Image alt text', 400, errors)
      const caption = optionalText(raw.caption, `${prefix}.caption`, 'Image caption', 400, errors)
      return caption ? { type: 'image', src, alt, caption } : { type: 'image', src, alt }
    }
    case 'richtext': {
      const rawHtml = requireText(raw.html, `${prefix}.html`, 'Article content', 200_000, errors)
      const html = sanitizeRichHtml(rawHtml)
      const visibleText = html.replace(/<[^>]*>/g, '').trim()
      const hasMedia = /<(?:img|hr|table)\b/i.test(html)
      if (rawHtml && !visibleText && !hasMedia) {
        errors[`${prefix}.html`] = 'Article content cannot be empty.'
      }
      let docJson: string | undefined
      if (typeof raw.docJson === 'string' && raw.docJson.trim()) {
        if (raw.docJson.length <= 300_000) {
          try {
            const parsedDoc: unknown = JSON.parse(raw.docJson)
            if (Array.isArray(parsedDoc) && parsedDoc.every((node) => isRecord(node))) {
              docJson = raw.docJson
            }
          } catch {
            // Ignore malformed Plate AST; html remains authoritative.
          }
        }
      }
      return docJson ? { type: 'richtext', html, docJson } : { type: 'richtext', html }
    }
    default: {
      errors[prefix] = `Unsupported block type "${raw.type}".`
      return null
    }
  }
}

export function parseBlogPostInput(raw: unknown): ParseResult<CmsBlogPostInput> {
  if (!isRecord(raw)) return { ok: false, errors: { _form: 'Invalid blog post payload.' } }
  const errors: Record<string, string> = {}

  const id = readOptionalId(raw.id, errors)
  const title = requireText(raw.title, 'title', 'Title', 240, errors)
  const slug = slugify(readString(raw.slug) || title)
  if (!slug) errors.slug = 'URL slug is required.'

  const standfirst = requireText(raw.standfirst, 'standfirst', 'Standfirst', 1000, errors)
  const categoryLabel = requireText(raw.categoryLabel, 'categoryLabel', 'Category', 80, errors)
  const categoryTone: Tone = isTone(raw.categoryTone) ? raw.categoryTone : 'teal'
  if (raw.categoryTone !== undefined && !isTone(raw.categoryTone)) {
    errors.categoryTone = 'Choose gold, blue, teal, or coral.'
  }

  const statusLabel = optionalText(raw.statusLabel, 'statusLabel', 'Status label', 80, errors) || 'Published'
  const readTime = optionalText(raw.readTime, 'readTime', 'Read time', 40, errors) || '5 min read'

  const metaTitle =
    optionalText(raw.metaTitle, 'metaTitle', 'Meta title', 240, errors) ||
    (title ? `${title} | Goalkeep` : '')
  const metaDescription =
    optionalText(raw.metaDescription, 'metaDescription', 'Meta description', 500, errors) ||
    standfirst.slice(0, 500)

  let author: Article['author'] = { name: '', role: '', photo: '', bio: '' }
  if (!isRecord(raw.author)) {
    errors.author = 'Author details are required.'
  } else {
    const name = requireText(raw.author.name, 'author.name', 'Author name', 120, errors)
    const role = requireText(raw.author.role, 'author.role', 'Author role', 160, errors)
    const photo = requireText(raw.author.photo, 'author.photo', 'Author photo URL', 500, errors)
    if (photo && !isSafeUrl(photo)) {
      errors['author.photo'] = 'Enter a valid author photo path or https:// URL.'
    }
    const bio = requireText(raw.author.bio, 'author.bio', 'Author bio', 1000, errors)
    author = { name, role, photo, bio }
  }

  let hero: Article['hero'] = { src: '', alt: '', caption: '', objectPosition: '50% 50%' }
  if (!isRecord(raw.hero)) {
    errors.hero = 'Hero image details are required.'
  } else {
    const src = requireText(raw.hero.src, 'hero.src', 'Hero image URL', 500, errors)
    if (src && !isSafeUrl(src)) {
      errors['hero.src'] = 'Enter a valid hero image path or https:// URL.'
    }
    const alt = requireText(raw.hero.alt, 'hero.alt', 'Hero alt text', 400, errors)
    const caption = optionalText(raw.hero.caption, 'hero.caption', 'Hero caption', 400, errors)
    const objectPosition = readString(raw.hero.objectPosition) || '50% 50%'
    if (objectPosition.length > 40 || !PHOTO_POSITION.test(objectPosition)) {
      errors['hero.objectPosition'] = 'Hero position must be a valid CSS object-position.'
    }
    hero = { src, alt, caption, objectPosition }
  }

  const body: Array<ArticleBlock> = []
  if (Array.isArray(raw.body)) {
    for (const [index, block] of raw.body.entries()) {
      const parsed = parseArticleBlock(block, index, errors)
      if (parsed) body.push(parsed)
    }
  }
  if (body.length === 0) {
    errors.body = 'Add at least one content block.'
  }

  const related: Array<RelatedPost> = []
  if (Array.isArray(raw.related)) {
    for (const [index, item] of raw.related.entries()) {
      if (!isRecord(item)) continue
      const itemTitle = requireText(item.title, `related.${index}.title`, 'Related title', 240, errors)
      const tagRaw = isRecord(item.tag) ? item.tag : {}
      const tagLabel = requireText(tagRaw.label, `related.${index}.tag.label`, 'Tag label', 80, errors)
      const tagTone: Tone = isTone(tagRaw.tone) ? tagRaw.tone : 'blue'
      const itemReadTime =
        optionalText(item.readTime, `related.${index}.readTime`, 'Read time', 40, errors) || '5 min read'
      const photoRaw = isRecord(item.photo) ? item.photo : {}
      const photoSrc = requireText(
        photoRaw.src,
        `related.${index}.photo.src`,
        'Related image URL',
        500,
        errors,
      )
      if (photoSrc && !isSafeUrl(photoSrc)) {
        errors[`related.${index}.photo.src`] = 'Enter a valid image path or https:// URL.'
      }
      const photoAlt = requireText(
        photoRaw.alt,
        `related.${index}.photo.alt`,
        'Related image alt text',
        400,
        errors,
      )
      const href = optionalText(item.href, `related.${index}.href`, 'Related link', 500, errors)
      if (href && !isSafeUrl(href)) {
        errors[`related.${index}.href`] = 'Enter a valid path or https:// URL.'
      }
      related.push({
        title: itemTitle,
        tag: { label: tagLabel, tone: tagTone },
        readTime: itemReadTime,
        photo: { src: photoSrc, alt: photoAlt },
        ...(href ? { href } : {}),
      })
    }
  }

  const published = readBool(raw.published, true)
  const sortOrder = readInt(raw.sortOrder, 0, 0, 10000)

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      id,
      slug,
      title,
      standfirst,
      categoryLabel,
      categoryTone,
      statusLabel,
      readTime,
      metaTitle,
      metaDescription,
      author,
      hero,
      body,
      related,
      published,
      sortOrder,
    },
  }
}
