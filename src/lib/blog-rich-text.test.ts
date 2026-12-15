import { render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { BlogRichEditor } from '@/components/admin/cms/blog-rich-editor'
import { ArticleBody } from '@/components/design/blog/article-body'
import { articles } from '@/content/design/blog'
import type { ArticleBlock } from '@/content/design/blog'
import { parseBlogPostInput, sanitizeRichHtml } from '@/server/cms/validate'
import {
  articleBlocksToRichDoc,
  countRichDocWords,
  createEmptyRichDoc,
  estimateReadTime,
  parseInlineHtml,
  richDocToArticleBlocks,
  richDocToHtml,
} from './blog-rich-text'
import type { RichDoc } from './blog-rich-text'

vi.mock('@/server/cms/admin-api', () => ({
  adminListMedia: vi.fn().mockResolvedValue([]),
}))

describe('parseInlineHtml', () => {
  it('parses inline marks, nested marks, line breaks, entities, and links', () => {
    const nodes = parseInlineHtml(
      'Read <strong><em>this &amp; that</em></strong>, <code>fn()</code>, <u>under</u>, <s>old</s><br>See <a href="https://idronline.org/a?x=1&amp;y=2">IDR</a>.',
    )

    expect(richDocToHtml([{ type: 'p', children: nodes }])).toBe(
      '<p>Read <strong><em>this &amp; that</em></strong>, <code>fn()</code>, <u>under</u>, <s>old</s><br>See <a href="https://idronline.org/a?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">IDR</a>.</p>',
    )
  })

  it('drops unsafe link protocols while preserving inner text', () => {
    const nodes = parseInlineHtml('Click <a href="javascript:alert(1)">here</a> now.')
    expect(richDocToHtml([{ type: 'p', children: nodes }])).toBe('<p>Click here now.</p>')
  })
})

describe('articleBlocksToRichDoc & legacy blog conversion', () => {
  it('converts which-way-does-your-data-travel with zero lost text and preserves the diagram', () => {
    const article = articles['which-way-does-your-data-travel']
    const { doc, preservedDiagrams } = articleBlocksToRichDoc(article.body)

    expect(preservedDiagrams).toEqual([{ type: 'diagram', id: 'extraction-circulation' }])

    const html = richDocToHtml(doc)
    // Passes server sanitizer verbatim
    expect(sanitizeRichHtml(html)).toBe(html)

    // Key phrases from every legacy block type are preserved
    expect(html).toContain('Most nonprofits we work with are not short on data.')
    expect(html).toContain('<strong>Extraction: </strong>Data is taken from the field')
    expect(html).toContain('<strong>Circulation: </strong>Data moves back to the people')
    expect(html).toContain('<h2>When the room is built, but the numbers aren’t there yet</h2>')
    expect(html).toContain(
      '<a href="https://idronline.org/article/health/is-meghalaya-learning-to-read-its-own-health-data" target="_blank" rel="noopener noreferrer">a recent piece in IDR</a>',
    )
    expect(html).toContain('<div class="dc-blog-callout"><strong>Goalkeep example to come: </strong>')
    expect(html).toContain(
      '<blockquote>When data only moves upward, the people closest to the work start to see it as something done to them, not something that serves them.</blockquote>',
    )
    expect(html).toContain(
      '<div class="dc-blog-callout">So here is a question to take back to your team: when was the last time data flowed back to the person who first entered it?</div>',
    )
    expect(html).toContain('<h3>Further reading</h3>')
    expect(html).toContain('Is Meghalaya learning to read its own health data?</a> — IDR</li>')
    expect(html).toContain('It’s time to rethink MEL</a> — IDR, based on a Sambodhi and Dasra report</li>')

    // Round-trips back into ArticleBlock[] and restores the identical RichDoc
    const savedBlocks = richDocToArticleBlocks(doc, preservedDiagrams)
    expect(savedBlocks).toHaveLength(2)
    expect(savedBlocks[0].type).toBe('richtext')
    expect(savedBlocks[1]).toEqual({ type: 'diagram', id: 'extraction-circulation' })

    const reloaded = articleBlocksToRichDoc(savedBlocks)
    expect(reloaded.doc).toEqual(doc)
    expect(reloaded.preservedDiagrams).toEqual(preservedDiagrams)

    // Passes full server-side parseBlogPostInput validation cleanly
    const validated = parseBlogPostInput({
      slug: article.slug,
      title: article.title,
      standfirst: article.standfirst,
      categoryLabel: article.category.label,
      categoryTone: article.category.tone,
      statusLabel: article.status,
      readTime: article.readTime,
      metaTitle: article.meta.title,
      metaDescription: article.meta.description,
      author: article.author,
      hero: article.hero,
      body: savedBlocks,
      related: article.related,
    })
    expect(validated.ok).toBe(true)
  })

  it('converts legacy image blocks with and without captions', () => {
    const blocks: Array<ArticleBlock> = [
      { type: 'image', src: '/design/hero.webp', alt: 'Field workshop', caption: 'Teachers reviewing data' },
      { type: 'image', src: '/design/plain.webp', alt: 'Plain photo' },
    ]
    const { doc } = articleBlocksToRichDoc(blocks)
    const html = richDocToHtml(doc)
    expect(html).toBe(
      '<figure><img src="/design/hero.webp" alt="Field workshop" loading="lazy"><figcaption>Teachers reviewing data</figcaption></figure>' +
        '<figure><img src="/design/plain.webp" alt="Plain photo" loading="lazy"></figure>',
    )
    expect(sanitizeRichHtml(html)).toBe(html)
  })

  it('returns an editable empty paragraph for empty block arrays', () => {
    const { doc, preservedDiagrams } = articleBlocksToRichDoc([])
    expect(doc).toEqual(createEmptyRichDoc())
    expect(preservedDiagrams).toEqual([])
    expect(richDocToHtml(doc)).toBe('')
  })

  it('falls back to parsing richtext html when docJson is missing or malformed', () => {
    const blocks: Array<ArticleBlock> = [
      {
        type: 'richtext',
        html: '<h2>Intro</h2><p>Hello <strong>team</strong></p><div class="dc-blog-callout">Remember this</div><hr>',
        docJson: '{not valid json',
      },
    ]
    const { doc } = articleBlocksToRichDoc(blocks)
    expect(richDocToHtml(doc)).toBe(
      '<h2>Intro</h2><p>Hello <strong>team</strong></p><div class="dc-blog-callout">Remember this</div><hr>',
    )
  })
})

describe('richDocToHtml', () => {
  it('serializes tables with thead, tbody, colSpan, and rowSpan', () => {
    const doc: RichDoc = [
      {
        type: 'table',
        children: [
          {
            type: 'tr',
            children: [
              { type: 'th', colSpan: 2, children: [{ type: 'p', children: [{ text: 'Quarterly metrics' }] }] },
            ],
          },
          {
            type: 'tr',
            children: [
              { type: 'td', rowSpan: 2, children: [{ type: 'p', children: [{ text: 'Q1' }] }] },
              { type: 'td', children: [{ type: 'p', children: [{ text: '18%', bold: true }] }] },
            ],
          },
          {
            type: 'tr',
            children: [
              { type: 'td', children: [{ type: 'p', children: [{ text: '82%' }] }] },
            ],
          },
        ],
      },
    ]

    const html = richDocToHtml(doc)
    expect(html).toBe(
      '<table><thead><tr><th colspan="2">Quarterly metrics</th></tr></thead><tbody><tr><td rowspan="2">Q1</td><td><strong>18%</strong></td></tr><tr><td>82%</td></tr></tbody></table>',
    )
    expect(sanitizeRichHtml(html)).toBe(html)
  })

  it('serializes bulleted, numbered, and nested classic lists', () => {
    const doc: RichDoc = [
      {
        type: 'ul',
        children: [
          {
            type: 'li',
            children: [
              { type: 'lic', children: [{ text: 'Parent item' }] },
              {
                type: 'ol',
                children: [
                  { type: 'li', children: [{ type: 'lic', children: [{ text: 'Step one', italic: true }] }] },
                  { type: 'li', children: [{ type: 'lic', children: [{ text: 'Step two' }] }] },
                ],
              },
            ],
          },
        ],
      },
    ]

    const html = richDocToHtml(doc)
    expect(html).toBe('<ul><li>Parent item<ol><li><em>Step one</em></li><li>Step two</li></ol></li></ul>')
    expect(sanitizeRichHtml(html)).toBe(html)
  })

  it('serializes internal and hash links without target=_blank and external links with target=_blank', () => {
    const doc: RichDoc = [
      {
        type: 'p',
        children: [
          { text: 'Visit ' },
          { type: 'a', url: '/case-studies/peepul', children: [{ text: 'Peepul' }] },
          { text: ' or ' },
          { type: 'a', url: '#top', children: [{ text: 'top' }] },
          { text: ' or ' },
          { type: 'a', url: 'https://goalkeep.org', children: [{ text: 'Goalkeep' }] },
          { text: '.' },
        ],
      },
    ]
    const html = richDocToHtml(doc)
    expect(html).toBe(
      '<p>Visit <a href="/case-studies/peepul">Peepul</a> or <a href="#top">top</a> or <a href="https://goalkeep.org" target="_blank" rel="noopener noreferrer">Goalkeep</a>.</p>',
    )
    expect(sanitizeRichHtml(html)).toBe(html)
  })

  it('escapes XSS payloads in text, alt text, captions, and blocks unsafe URLs', () => {
    const doc: RichDoc = [
      {
        type: 'p',
        children: [
          { text: '<script>alert("xss")</script> & ' },
          { type: 'a', url: 'javascript:alert(1)', children: [{ text: 'bad link' }] },
          { text: ' ' },
          { type: 'a', url: 'https://example.com/?a=1&b="x"', children: [{ text: 'good' }] },
          { text: '' },
        ],
      },
      {
        type: 'img',
        url: 'javascript:alert(1)',
        alt: 'blocked',
        children: [{ text: '' }],
      },
      {
        type: 'img',
        url: '/api/media/safe.webp',
        alt: 'Quote " & <tag>',
        caption: '<img src=x onerror=alert(1)>',
        children: [{ text: '' }],
      },
    ]

    const html = richDocToHtml(doc)
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;script&gt;alert("xss")&lt;/script&gt; &amp; bad link')
    expect(html).toContain('alt="Quote &quot; &amp; &lt;tag&gt;"')
    expect(html).toContain('<figcaption>&lt;img src=x onerror=alert(1)&gt;</figcaption>')
    expect(sanitizeRichHtml(html)).toBe(html)

    const parsed = new DOMParser().parseFromString(html, 'text/html')
    expect(parsed.querySelectorAll('script')).toHaveLength(0)
    expect(parsed.querySelectorAll('[onerror]')).toHaveLength(0)
    expect(parsed.querySelectorAll('img')).toHaveLength(1)
  })
})

describe('word count & read time helpers', () => {
  it('estimates read time from document word count with a 1-minute floor', () => {
    expect(countRichDocWords(createEmptyRichDoc())).toBe(0)
    expect(estimateReadTime(createEmptyRichDoc())).toBe('1 min read')

    const article = articles['which-way-does-your-data-travel']
    const { doc } = articleBlocksToRichDoc(article.body)
    expect(countRichDocWords(doc)).toBeGreaterThan(300)
    expect(estimateReadTime(doc)).toMatch(/^\d+ min read$/)
  })
})

describe('BlogRichEditor & ArticleBody runtime integration', () => {
  it('mounts Plate v53 editor with toolbar controls and renders converted article content', async () => {
    const article = articles['which-way-does-your-data-travel']
    const { doc } = articleBlocksToRichDoc(article.body)

    render(createElement(BlogRichEditor, { initialValue: doc, onChange: () => undefined }))

    expect(await screen.findByRole('toolbar', { name: 'Article formatting' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Heading 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Callout box' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Insert table' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Insert image' })).toBeTruthy()
    expect(screen.getByText(/When the room is built, but the numbers aren’t there yet/)).toBeTruthy()
  })

  it('renders richtext blocks inside .dc-blog-rich in ArticleBody', () => {
    const article = articles['which-way-does-your-data-travel']
    const { doc, preservedDiagrams } = articleBlocksToRichDoc(article.body)
    const richArticle = {
      ...article,
      body: richDocToArticleBlocks(doc, preservedDiagrams),
    }

    const { container } = render(createElement(ArticleBody, { article: richArticle }))
    const richWrap = container.querySelector('.dc-blog-rich')
    expect(richWrap).not.toBeNull()
    expect(richWrap?.querySelector('h2')?.textContent).toBe(
      'When the room is built, but the numbers aren’t there yet',
    )
    expect(richWrap?.querySelector('.dc-blog-callout')).not.toBeNull()
    expect(richWrap?.querySelector('blockquote')).not.toBeNull()
  })
})
