import type { ArticleBlock } from '@/content/design/blog'

export type DiagramBlock = Extract<ArticleBlock, { type: 'diagram' }>

export type RichTextLeaf = {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  code?: boolean
}

export type RichLinkElement = {
  type: 'a'
  url: string
  children: Array<RichTextLeaf>
}

export type RichInlineNode = RichTextLeaf | RichLinkElement

export type RichParagraphElement = {
  type: 'p'
  children: Array<RichInlineNode>
}

export type RichHeadingElement = {
  type: 'h2' | 'h3' | 'h4'
  children: Array<RichInlineNode>
}

export type RichBlockquoteElement = {
  type: 'blockquote'
  children: Array<RichInlineNode>
}

export type RichCalloutElement = {
  type: 'callout'
  children: Array<RichInlineNode>
}

export type RichHrElement = {
  type: 'hr'
  children: Array<RichTextLeaf>
}

export type RichImageElement = {
  type: 'img'
  url: string
  alt: string
  caption?: string
  children: Array<RichTextLeaf>
}

export type RichListItemContentElement = {
  type: 'lic'
  children: Array<RichInlineNode>
}

export type RichListItemElement = {
  type: 'li'
  children: Array<RichListItemContentElement | RichListElement | RichParagraphElement | RichInlineNode>
}

export type RichListElement = {
  type: 'ul' | 'ol'
  children: Array<RichListItemElement>
}

export type RichTableCellElement = {
  type: 'th' | 'td'
  colSpan?: number
  rowSpan?: number
  children: Array<RichParagraphElement | RichListElement | RichInlineNode>
}

export type RichTableRowElement = {
  type: 'tr'
  children: Array<RichTableCellElement>
}

export type RichTableElement = {
  type: 'table'
  children: Array<RichTableRowElement>
}

export type RichElement =
  | RichParagraphElement
  | RichHeadingElement
  | RichBlockquoteElement
  | RichCalloutElement
  | RichHrElement
  | RichImageElement
  | RichListElement
  | RichListItemElement
  | RichListItemContentElement
  | RichTableElement
  | RichTableRowElement
  | RichTableCellElement
  | RichLinkElement

export type RichNode = RichElement | RichTextLeaf

export type RichDoc = Array<RichElement>

export function createEmptyRichDoc(): RichDoc {
  return [{ type: 'p', children: [{ text: '' }] }]
}

export function isRichTextLeaf(node: unknown): node is RichTextLeaf {
  return typeof node === 'object' && node !== null && 'text' in node && typeof node.text === 'string'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSafeRichUrl(url: string, allowHash = false): boolean {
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

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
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
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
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

type InlineMarks = {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  code?: boolean
}

function buildLeaf(text: string, marks: InlineMarks): RichTextLeaf {
  const leaf: RichTextLeaf = { text }
  if (marks.bold) leaf.bold = true
  if (marks.italic) leaf.italic = true
  if (marks.underline) leaf.underline = true
  if (marks.strikethrough) leaf.strikethrough = true
  if (marks.code) leaf.code = true
  return leaf
}

function ensureInlineBoundaryLeaves(nodes: Array<RichInlineNode>): Array<RichInlineNode> {
  if (nodes.length === 0) return [{ text: '' }]
  const out: Array<RichInlineNode> = []
  for (const node of nodes) {
    if (!isRichTextLeaf(node)) {
      const prev = out.at(-1)
      if (!prev || !isRichTextLeaf(prev)) {
        out.push({ text: '' })
      }
      out.push(node)
    } else {
      const prev = out.at(-1)
      if (
        prev &&
        isRichTextLeaf(prev) &&
        Boolean(prev.bold) === Boolean(node.bold) &&
        Boolean(prev.italic) === Boolean(node.italic) &&
        Boolean(prev.underline) === Boolean(node.underline) &&
        Boolean(prev.strikethrough) === Boolean(node.strikethrough) &&
        Boolean(prev.code) === Boolean(node.code)
      ) {
        prev.text += node.text
      } else {
        out.push(node)
      }
    }
  }
  if (!isRichTextLeaf(out[out.length - 1])) {
    out.push({ text: '' })
  }
  return out
}

/**
 * Parses authored inline HTML (`<em>`, `<strong>`, `<u>`, `<s>`, `<code>`,
 * `<br>`, `<a href="...">`) into Slate/Plate inline nodes without dropping text.
 */
export function parseInlineHtml(html: string): Array<RichInlineNode> {
  if (!html) return [{ text: '' }]

  const nodes: Array<RichInlineNode> = []
  const markCounts = {
    bold: 0,
    italic: 0,
    underline: 0,
    strikethrough: 0,
    code: 0,
  }
  let activeLink: { url: string; children: Array<RichTextLeaf> } | null = null

  const currentMarks = (): InlineMarks => ({
    bold: markCounts.bold > 0,
    italic: markCounts.italic > 0,
    underline: markCounts.underline > 0,
    strikethrough: markCounts.strikethrough > 0,
    code: markCounts.code > 0,
  })

  const pushText = (rawText: string) => {
    if (!rawText) return
    const leaf = buildLeaf(rawText, currentMarks())
    if (activeLink) {
      activeLink.children.push(leaf)
    } else {
      nodes.push(leaf)
    }
  }

  const flushLink = () => {
    if (!activeLink) return
    const children = activeLink.children.length > 0 ? activeLink.children : [{ text: activeLink.url }]
    nodes.push({
      type: 'a',
      url: activeLink.url,
      children,
    })
    activeLink = null
  }

  const tokenPattern = /<[^>]*>|[^<]+/g
  let match: RegExpExecArray | null
  while ((match = tokenPattern.exec(html)) !== null) {
    const token = match[0]
    if (!token.startsWith('<')) {
      pushText(decodeHtmlEntities(token))
      continue
    }

    if (/^<\s*br(?:\s[^>]*)?\/?\s*>$/i.test(token)) {
      pushText('\n')
      continue
    }

    const closeMatch = /^<\s*\/\s*([a-zA-Z0-9]+)\s*>$/i.exec(token)
    if (closeMatch) {
      const tag = closeMatch[1].toLowerCase()
      if (tag === 'strong' || tag === 'b') markCounts.bold = Math.max(0, markCounts.bold - 1)
      else if (tag === 'em' || tag === 'i') markCounts.italic = Math.max(0, markCounts.italic - 1)
      else if (tag === 'u') markCounts.underline = Math.max(0, markCounts.underline - 1)
      else if (tag === 's' || tag === 'del') markCounts.strikethrough = Math.max(0, markCounts.strikethrough - 1)
      else if (tag === 'code') markCounts.code = Math.max(0, markCounts.code - 1)
      else if (tag === 'a') flushLink()
      continue
    }

    const openMatch = /^<\s*([a-zA-Z0-9]+)(\s[^>]*)?\/?\s*>$/i.exec(token)
    if (!openMatch) continue
    const openGroups: Array<string | undefined> = openMatch
    const tag = openMatch[1].toLowerCase()
    const attrs = openGroups[2] ?? ''

    if (tag === 'strong' || tag === 'b') markCounts.bold += 1
    else if (tag === 'em' || tag === 'i') markCounts.italic += 1
    else if (tag === 'u') markCounts.underline += 1
    else if (tag === 's' || tag === 'del') markCounts.strikethrough += 1
    else if (tag === 'code') markCounts.code += 1
    else if (tag === 'a') {
      flushLink()
      const rawHref = extractAttr(attrs, 'href')
      const decoded = rawHref ? decodeHtmlEntities(rawHref).trim() : ''
      if (decoded && isSafeRichUrl(decoded, true)) {
        activeLink = { url: decoded, children: [] }
      }
    }
  }

  flushLink()
  return ensureInlineBoundaryLeaves(nodes)
}

function normalizeLeaf(raw: unknown): RichTextLeaf {
  if (!isRecord(raw) || typeof raw.text !== 'string') {
    return { text: '' }
  }
  const leaf: RichTextLeaf = { text: raw.text }
  if (raw.bold === true) leaf.bold = true
  if (raw.italic === true) leaf.italic = true
  if (raw.underline === true) leaf.underline = true
  if (raw.strikethrough === true) leaf.strikethrough = true
  if (raw.code === true) leaf.code = true
  return leaf
}

function normalizeInlineNodes(rawChildren: unknown): Array<RichInlineNode> {
  if (!Array.isArray(rawChildren) || rawChildren.length === 0) {
    return [{ text: '' }]
  }
  const out: Array<RichInlineNode> = []
  for (const child of rawChildren) {
    if (isRichTextLeaf(child)) {
      out.push(normalizeLeaf(child))
    } else if (isRecord(child) && child.type === 'a' && typeof child.url === 'string') {
      const linkLeaves = Array.isArray(child.children)
        ? child.children.filter(isRichTextLeaf).map(normalizeLeaf)
        : [{ text: '' }]
      out.push({
        type: 'a',
        url: child.url,
        children: linkLeaves.length > 0 ? linkLeaves : [{ text: '' }],
      })
    } else if (isRecord(child) && Array.isArray(child.children)) {
      for (const nested of normalizeInlineNodes(child.children)) {
        out.push(nested)
      }
    }
  }
  return ensureInlineBoundaryLeaves(out)
}

function extractCaptionText(raw: unknown): string | undefined {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    return trimmed || undefined
  }
  if (Array.isArray(raw)) {
    const parts: Array<string> = []
    for (const item of raw) {
      if (isRichTextLeaf(item)) parts.push(item.text)
      else if (isRecord(item) && Array.isArray(item.children)) {
        const nested = extractCaptionText(item.children)
        if (nested) parts.push(nested)
      }
    }
    const joined = parts.join('').trim()
    return joined || undefined
  }
  return undefined
}

function normalizePositiveSpan(raw: unknown, max: number): number | undefined {
  const num = Number(raw)
  if (Number.isInteger(num) && num > 1 && num <= max) return num
  return undefined
}

function normalizeListItem(raw: unknown): RichListItemElement | null {
  if (!isRecord(raw) || raw.type !== 'li' || !Array.isArray(raw.children)) return null
  const children: RichListItemElement['children'] = []
  for (const child of raw.children) {
    if (isRecord(child) && child.type === 'lic') {
      children.push({ type: 'lic', children: normalizeInlineNodes(child.children) })
    } else if (isRecord(child) && (child.type === 'ul' || child.type === 'ol')) {
      const nestedList = normalizeList(child)
      if (nestedList) children.push(nestedList)
    } else if (isRecord(child) && child.type === 'p') {
      children.push({ type: 'lic', children: normalizeInlineNodes(child.children) })
    } else if (isRichTextLeaf(child)) {
      children.push({ type: 'lic', children: [normalizeLeaf(child)] })
    }
  }
  if (children.length === 0) {
    children.push({ type: 'lic', children: [{ text: '' }] })
  }
  return { type: 'li', children }
}

function normalizeList(raw: unknown): RichListElement | null {
  if (!isRecord(raw) || (raw.type !== 'ul' && raw.type !== 'ol') || !Array.isArray(raw.children)) {
    return null
  }
  const items: Array<RichListItemElement> = []
  for (const child of raw.children) {
    const item = normalizeListItem(child)
    if (item) items.push(item)
  }
  if (items.length === 0) {
    items.push({ type: 'li', children: [{ type: 'lic', children: [{ text: '' }] }] })
  }
  return { type: raw.type, children: items }
}

function normalizeTableCell(raw: unknown): RichTableCellElement | null {
  if (!isRecord(raw) || (raw.type !== 'th' && raw.type !== 'td') || !Array.isArray(raw.children)) {
    return null
  }
  const colSpan = normalizePositiveSpan(raw.colSpan ?? raw.colspan, 20)
  const rowSpan = normalizePositiveSpan(raw.rowSpan ?? raw.rowspan, 50)
  const children: RichTableCellElement['children'] = []

  const pendingInline: Array<RichInlineNode> = []
  const flushInline = () => {
    if (pendingInline.length === 0) return
    children.push({ type: 'p', children: ensureInlineBoundaryLeaves([...pendingInline]) })
    pendingInline.length = 0
  }

  for (const child of raw.children) {
    if (isRecord(child) && child.type === 'p') {
      flushInline()
      children.push({ type: 'p', children: normalizeInlineNodes(child.children) })
    } else if (isRecord(child) && (child.type === 'ul' || child.type === 'ol')) {
      flushInline()
      const list = normalizeList(child)
      if (list) children.push(list)
    } else if (isRichTextLeaf(child)) {
      pendingInline.push(normalizeLeaf(child))
    } else if (isRecord(child) && child.type === 'a' && typeof child.url === 'string') {
      const normalized = normalizeInlineNodes([child])
      for (const n of normalized) pendingInline.push(n)
    } else if (isRecord(child) && Array.isArray(child.children)) {
      flushInline()
      children.push({ type: 'p', children: normalizeInlineNodes(child.children) })
    }
  }
  flushInline()

  if (children.length === 0) {
    children.push({ type: 'p', children: [{ text: '' }] })
  }

  return {
    type: raw.type,
    ...(colSpan ? { colSpan } : {}),
    ...(rowSpan ? { rowSpan } : {}),
    children,
  }
}

function normalizeTable(raw: unknown): RichTableElement | null {
  if (!isRecord(raw) || raw.type !== 'table' || !Array.isArray(raw.children)) return null
  const rows: Array<RichTableRowElement> = []
  for (const row of raw.children) {
    if (!isRecord(row) || row.type !== 'tr' || !Array.isArray(row.children)) continue
    const cells: Array<RichTableCellElement> = []
    for (const cell of row.children) {
      const normalized = normalizeTableCell(cell)
      if (normalized) cells.push(normalized)
    }
    if (cells.length > 0) {
      rows.push({ type: 'tr', children: cells })
    }
  }
  if (rows.length === 0) return null
  return { type: 'table', children: rows }
}

function normalizeElement(raw: unknown): RichElement | null {
  if (!isRecord(raw) || typeof raw.type !== 'string') return null

  switch (raw.type) {
    case 'p':
      return { type: 'p', children: normalizeInlineNodes(raw.children) }
    case 'h2':
    case 'h3':
    case 'h4':
      return { type: raw.type, children: normalizeInlineNodes(raw.children) }
    case 'blockquote':
      return { type: 'blockquote', children: normalizeInlineNodes(raw.children) }
    case 'callout':
      return { type: 'callout', children: normalizeInlineNodes(raw.children) }
    case 'hr':
      return { type: 'hr', children: [{ text: '' }] }
    case 'img': {
      const url = typeof raw.url === 'string' ? raw.url.trim() : ''
      const alt = typeof raw.alt === 'string' ? raw.alt.trim() : ''
      const caption = extractCaptionText(raw.caption)
      return {
        type: 'img',
        url,
        alt,
        ...(caption ? { caption } : {}),
        children: [{ text: '' }],
      }
    }
    case 'ul':
    case 'ol':
      return normalizeList(raw)
    case 'table':
      return normalizeTable(raw)
    default:
      if (Array.isArray(raw.children)) {
        return { type: 'p', children: normalizeInlineNodes(raw.children) }
      }
      return null
  }
}

export function parseRichDocJson(docJson: string | undefined): RichDoc | null {
  if (!docJson || !docJson.trim()) return null
  try {
    const parsed: unknown = JSON.parse(docJson)
    if (!Array.isArray(parsed)) return null
    const doc: RichDoc = []
    for (const item of parsed) {
      const normalized = normalizeElement(item)
      if (normalized) doc.push(normalized)
    }
    return doc.length > 0 ? doc : null
  } catch {
    return null
  }
}

function richHtmlFallbackToDoc(html: string): RichDoc {
  const trimmed = html.trim()
  if (!trimmed) return createEmptyRichDoc()

  const doc: RichDoc = []
  const blockPattern =
    /<(h2|h3|h4|p|blockquote)\b[^>]*>([\s\S]*?)<\/\1>|<div\b[^>]*class="[^"]*dc-blog-callout[^"]*"[^>]*>([\s\S]*?)<\/div>|<hr\b[^>]*\/?>|<figure\b[^>]*>([\s\S]*?)<\/figure>|<(ul|ol)\b[^>]*>([\s\S]*?)<\/\5>/gi
  let match: RegExpExecArray | null
  while ((match = blockPattern.exec(trimmed)) !== null) {
    const groups: Array<string | undefined> = match
    if (groups[1]) {
      const tag = groups[1].toLowerCase() as 'h2' | 'h3' | 'h4' | 'p' | 'blockquote'
      doc.push({ type: tag, children: parseInlineHtml(groups[2] ?? '') })
    } else if (groups[3] !== undefined) {
      doc.push({ type: 'callout', children: parseInlineHtml(groups[3]) })
    } else if (/^<hr\b/i.test(match[0])) {
      doc.push({ type: 'hr', children: [{ text: '' }] })
    } else if (groups[4] !== undefined) {
      const inner = groups[4]
      const imgMatch = /<img\b([^>]*)>/i.exec(inner)
      if (imgMatch) {
        const url = decodeHtmlEntities(extractAttr(imgMatch[1], 'src') ?? '').trim()
        const alt = decodeHtmlEntities(extractAttr(imgMatch[1], 'alt') ?? '').trim()
        const capMatch = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(inner)
        const caption = capMatch ? decodeHtmlEntities(capMatch[1].replace(/<[^>]*>/g, '')).trim() : ''
        if (url) {
          doc.push({
            type: 'img',
            url,
            alt,
            ...(caption ? { caption } : {}),
            children: [{ text: '' }],
          })
        }
      }
    } else if (groups[5]) {
      const listType = groups[5].toLowerCase() as 'ul' | 'ol'
      const liPattern = /<li\b[^>]*>([\s\S]*?)<\/li>/gi
      const items: Array<RichListItemElement> = []
      let liMatch: RegExpExecArray | null
      while ((liMatch = liPattern.exec(groups[6] ?? '')) !== null) {
        items.push({ type: 'li', children: [{ type: 'lic', children: parseInlineHtml(liMatch[1]) }] })
      }
      if (items.length > 0) {
        doc.push({ type: listType, children: items })
      }
    }
  }

  if (doc.length > 0) return doc
  return [{ type: 'p', children: parseInlineHtml(trimmed) }]
}

/**
 * Converts stored `ArticleBlock[]` (either a Plate `richtext` block or legacy
 * structured blocks) into an editable Plate `RichDoc` while preserving any
 * interactive `diagram` blocks separately.
 */
export function articleBlocksToRichDoc(blocks: Array<ArticleBlock>): {
  doc: RichDoc
  preservedDiagrams: Array<DiagramBlock>
} {
  const preservedDiagrams: Array<DiagramBlock> = []
  for (const block of blocks) {
    if (block.type === 'diagram') preservedDiagrams.push(block)
  }

  const richBlock = blocks.find(
    (block): block is Extract<ArticleBlock, { type: 'richtext' }> => block.type === 'richtext',
  )
  if (richBlock) {
    const parsed = parseRichDocJson(richBlock.docJson)
    if (parsed) {
      return { doc: parsed, preservedDiagrams }
    }
    return { doc: richHtmlFallbackToDoc(richBlock.html), preservedDiagrams }
  }

  const doc: RichDoc = []

  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph': {
        doc.push({ type: 'p', children: parseInlineHtml(block.html) })
        break
      }
      case 'heading': {
        doc.push({ type: 'h2', children: [{ text: block.text }] })
        break
      }
      case 'quote': {
        doc.push({ type: 'blockquote', children: [{ text: block.text }] })
        break
      }
      case 'callout': {
        doc.push({ type: 'callout', children: [{ text: block.text }] })
        break
      }
      case 'image': {
        doc.push({
          type: 'img',
          url: block.src,
          alt: block.alt,
          ...(block.caption ? { caption: block.caption } : {}),
          children: [{ text: '' }],
        })
        break
      }
      case 'definitions': {
        if (block.items.length > 0) {
          doc.push({
            type: 'ul',
            children: block.items.map((item) => ({
              type: 'li',
              children: [
                {
                  type: 'lic',
                  children: item.label
                    ? [{ text: `${item.label}: `, bold: true }, { text: item.text }]
                    : [{ text: item.text }],
                },
              ],
            })),
          })
        }
        break
      }
      case 'reading': {
        if (block.label.trim()) {
          doc.push({ type: 'h3', children: [{ text: block.label }] })
        }
        if (block.items.length > 0) {
          doc.push({
            type: 'ul',
            children: block.items.map((item) => {
              const inline: Array<RichInlineNode> = item.href
                ? [
                    { text: '' },
                    {
                      type: 'a',
                      url: item.href,
                      children: [{ text: item.title || item.href }],
                    },
                    { text: item.source ? ` — ${item.source}` : '' },
                  ]
                : [{ text: item.source ? `${item.title} — ${item.source}` : item.title }]
              return {
                type: 'li',
                children: [{ type: 'lic', children: inline }],
              }
            }),
          })
        }
        break
      }
      case 'placeholder': {
        const children: Array<RichInlineNode> = block.label.trim()
          ? [{ text: `${block.label}: `, bold: true }, { text: block.text }]
          : [{ text: block.text }]
        doc.push({ type: 'callout', children })
        break
      }
      case 'diagram': {
        // Preserved separately in preservedDiagrams.
        break
      }
      case 'richtext': {
        break
      }
    }
  }

  return {
    doc: doc.length > 0 ? doc : createEmptyRichDoc(),
    preservedDiagrams,
  }
}

function serializeLeaf(leaf: RichTextLeaf): string {
  if (!leaf.text) return ''
  let out = escapeHtmlText(leaf.text).replace(/\r?\n/g, '<br>')
  if (leaf.code) out = `<code>${out}</code>`
  if (leaf.strikethrough) out = `<s>${out}</s>`
  if (leaf.underline) out = `<u>${out}</u>`
  if (leaf.italic) out = `<em>${out}</em>`
  if (leaf.bold) out = `<strong>${out}</strong>`
  return out
}

function serializeInlineNodes(nodes: Array<RichInlineNode | RichNode>): string {
  let out = ''
  for (const node of nodes) {
    if (isRichTextLeaf(node)) {
      out += serializeLeaf(node)
    } else if (node.type === 'a') {
      const inner = node.children.map(serializeLeaf).join('')
      const url = node.url.trim()
      if (!inner) continue
      if (!isSafeRichUrl(url, true)) {
        out += inner
        continue
      }
      const isExternal = /^https?:\/\//i.test(url)
      out += isExternal
        ? `<a href="${escapeHtmlAttr(url)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
        : `<a href="${escapeHtmlAttr(url)}">${inner}</a>`
    } else if ('children' in node && Array.isArray(node.children)) {
      out += serializeInlineNodes(node.children)
    }
  }
  return out
}

function serializeList(list: RichListElement): string {
  const itemsHtml = list.children
    .map((li) => {
      let inner = ''
      for (const child of li.children) {
        if (isRichTextLeaf(child)) {
          inner += serializeLeaf(child)
        } else if (child.type === 'lic' || child.type === 'p') {
          inner += serializeInlineNodes(child.children)
        } else if (child.type === 'ul' || child.type === 'ol') {
          inner += serializeList(child)
        } else {
          inner += serializeInlineNodes([child])
        }
      }
      return inner ? `<li>${inner}</li>` : ''
    })
    .filter(Boolean)
    .join('')

  if (!itemsHtml) return ''
  return `<${list.type}>${itemsHtml}</${list.type}>`
}

function serializeTableCell(cell: RichTableCellElement): string {
  const attrs: Array<string> = []
  const colSpan = normalizePositiveSpan(cell.colSpan, 20)
  const rowSpan = normalizePositiveSpan(cell.rowSpan, 50)
  if (colSpan) attrs.push(`colspan="${colSpan}"`)
  if (rowSpan) attrs.push(`rowspan="${rowSpan}"`)

  let inner = ''
  if (cell.children.length === 1 && !isRichTextLeaf(cell.children[0]) && cell.children[0].type === 'p') {
    inner = serializeInlineNodes(cell.children[0].children)
  } else {
    const parts: Array<string> = []
    for (const child of cell.children) {
      if (isRichTextLeaf(child)) {
        const html = serializeLeaf(child)
        if (html) parts.push(html)
      } else if (child.type === 'p') {
        const html = serializeInlineNodes(child.children)
        if (html) parts.push(`<p>${html}</p>`)
      } else if (child.type === 'ul' || child.type === 'ol') {
        const html = serializeList(child)
        if (html) parts.push(html)
      } else {
        const html = serializeInlineNodes([child])
        if (html) parts.push(html)
      }
    }
    inner = parts.join('')
  }

  const openTag = attrs.length > 0 ? `<${cell.type} ${attrs.join(' ')}>` : `<${cell.type}>`
  return `${openTag}${inner}</${cell.type}>`
}

function serializeTable(table: RichTableElement): string {
  if (table.children.length === 0) return ''

  let headerRowCount = 0
  for (const row of table.children) {
    if (row.children.length > 0 && row.children.every((cell) => cell.type === 'th')) {
      headerRowCount += 1
    } else {
      break
    }
  }

  const renderRows = (rows: Array<RichTableRowElement>) =>
    rows
      .map((row) => `<tr>${row.children.map(serializeTableCell).join('')}</tr>`)
      .join('')

  const headRows = table.children.slice(0, headerRowCount)
  const bodyRows = table.children.slice(headerRowCount)

  let inner = ''
  if (headRows.length > 0) inner += `<thead>${renderRows(headRows)}</thead>`
  if (bodyRows.length > 0) inner += `<tbody>${renderRows(bodyRows)}</tbody>`
  if (!inner) return ''
  return `<table>${inner}</table>`
}

function serializeElement(node: RichElement): string {
  switch (node.type) {
    case 'p': {
      const inner = serializeInlineNodes(node.children)
      return inner.trim() ? `<p>${inner}</p>` : ''
    }
    case 'h2':
    case 'h3':
    case 'h4': {
      const inner = serializeInlineNodes(node.children)
      return inner.trim() ? `<${node.type}>${inner}</${node.type}>` : ''
    }
    case 'blockquote': {
      const inner = serializeInlineNodes(node.children)
      return inner.trim() ? `<blockquote>${inner}</blockquote>` : ''
    }
    case 'callout': {
      const inner = serializeInlineNodes(node.children)
      return inner.trim() ? `<div class="dc-blog-callout">${inner}</div>` : ''
    }
    case 'hr':
      return '<hr>'
    case 'img': {
      const url = node.url.trim()
      if (!isSafeRichUrl(url, false)) return ''
      const alt = node.alt.trim().slice(0, 400)
      const caption = node.caption?.trim()
      const imgTag = `<img src="${escapeHtmlAttr(url)}" alt="${escapeHtmlAttr(alt)}" loading="lazy">`
      const capTag = caption ? `<figcaption>${escapeHtmlText(caption)}</figcaption>` : ''
      return `<figure>${imgTag}${capTag}</figure>`
    }
    case 'ul':
    case 'ol':
      return serializeList(node)
    case 'table':
      return serializeTable(node)
    case 'a':
      return serializeInlineNodes([node])
    case 'li':
    case 'lic':
    case 'tr':
    case 'th':
    case 'td':
      return serializeInlineNodes(node.children)
  }
}

/**
 * Deterministically serializes a Plate `RichDoc` to clean semantic HTML that
 * passes `sanitizeRichHtml` verbatim.
 */
export function richDocToHtml(doc: RichDoc): string {
  return doc
    .map((node) => serializeElement(node))
    .filter(Boolean)
    .join('')
}

/**
 * Wraps the serialized rich document and any preserved interactive diagrams
 * back into `ArticleBlock[]` for saving via the CMS API.
 */
export function richDocToArticleBlocks(
  doc: RichDoc,
  preservedDiagrams: Array<DiagramBlock> = [],
): Array<ArticleBlock> {
  const html = richDocToHtml(doc)
  return [
    {
      type: 'richtext',
      html,
      docJson: JSON.stringify(doc),
    },
    ...preservedDiagrams,
  ]
}

function collectNodeText(node: RichNode, parts: Array<string>): void {
  if (isRichTextLeaf(node)) {
    if (node.text) parts.push(node.text)
    return
  }
  if (node.type === 'img' && node.caption) {
    parts.push(node.caption)
  }
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children) {
      collectNodeText(child, parts)
    }
  }
}

export function countRichDocWords(doc: RichDoc): number {
  const parts: Array<string> = []
  for (const node of doc) collectNodeText(node, parts)
  const words = parts
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return words.length
}

export function estimateReadTime(doc: RichDoc): string {
  const words = countRichDocWords(doc)
  const minutes = Math.max(1, Math.round(words / 220))
  return `${minutes} min read`
}
