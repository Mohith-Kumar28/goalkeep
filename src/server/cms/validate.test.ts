import { describe, expect, it } from 'vitest'
import { defaultProgramBadge, formatReadableDate, programBadge } from './types'
import {
  MAX_MEDIA_BYTES,
  isSafeUrl,
  parseAnalyticsSettings,
  parseBannerItemInput,
  parseBlogPostInput,
  parseCaseStudyInput,
  parseEditionInput,
  parseNotificationEmail,
  parsePartnerInput,
  parseProgramDateInput,
  parseTeamMemberInput,
  sanitizeInlineHtml,
  sanitizeRichHtml,
  slugify,
  validateMediaUpload,
} from './validate'

describe('slugify', () => {
  it('lowercases, strips diacritics, and collapses punctuation into hyphens', () => {
    expect(slugify('Hello, World! — Goalkeep 3.0')).toBe('hello-world-goalkeep-3-0')
    expect(slugify('Café & Résumé')).toBe('cafe-resume')
    expect(slugify('  ---Already-Clean---  ')).toBe('already-clean')
  })

  it('caps slug length at 120 characters', () => {
    expect(slugify('a'.repeat(200))).toHaveLength(120)
  })
})

describe('isSafeUrl', () => {
  it('accepts root-relative paths, http, https, and optional hash anchors', () => {
    expect(isSafeUrl('/programs/kickstarter')).toBe(true)
    expect(isSafeUrl('/api/media/abc-123')).toBe(true)
    expect(isSafeUrl('https://goalkeep.org/about?ref=1')).toBe(true)
    expect(isSafeUrl('http://localhost:3000/test')).toBe(true)
    expect(isSafeUrl('#contact', true)).toBe(true)
    expect(isSafeUrl('#contact', false)).toBe(false)
  })

  it('rejects javascript, data, protocol-relative, control characters, and empty URLs', () => {
    expect(isSafeUrl('')).toBe(false)
    expect(isSafeUrl('   ')).toBe(false)
    expect(isSafeUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeUrl('JAVASCRIPT:alert(1)')).toBe(false)
    expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isSafeUrl('vbscript:msgbox(1)')).toBe(false)
    expect(isSafeUrl('//evil.example/phish')).toBe(false)
    expect(isSafeUrl('/\\evil.example')).toBe(false)
    expect(isSafeUrl('https://example.com/with space')).toBe(false)
    expect(isSafeUrl('https://example.com/\nfoo')).toBe(false)
    expect(isSafeUrl('#', true)).toBe(false)
  })
})

describe('sanitizeInlineHtml', () => {
  it('preserves allowed inline formatting tags and safe links', () => {
    const input =
      'Build <em>real</em> <strong>impact</strong><br/>Read <a href="https://idronline.org/a?x=1&amp;y=2">IDR</a> or <a href="/about">About</a>.'
    expect(sanitizeInlineHtml(input)).toBe(
      'Build <em>real</em> <strong>impact</strong><br>Read <a href="https://idronline.org/a?x=1&amp;y=2">IDR</a> or <a href="/about">About</a>.',
    )
  })

  it('strips scripts, styles, disallowed tags, event handlers, and unsafe hrefs', () => {
    expect(sanitizeInlineHtml('<script>alert(1)</script>Safe')).toBe('Safe')
    expect(sanitizeInlineHtml('<style>body{display:none}</style>Visible')).toBe('Visible')
    expect(sanitizeInlineHtml('<img src="x" onerror="alert(1)">Text')).toBe('Text')
    expect(sanitizeInlineHtml('<svg onload="alert(1)"></svg>Clean')).toBe('Clean')
    expect(sanitizeInlineHtml('<em onclick="alert(1)" style="color:red">hi</em>')).toBe(
      '<em>hi</em>',
    )
    expect(
      sanitizeInlineHtml('<a href="javascript:alert(1)" onclick="evil()">click</a>'),
    ).toBe('click')
    expect(
      sanitizeInlineHtml('<a href="&#x6a;&#x61;vascript:alert(1)">encoded</a>'),
    ).toBe('encoded')
    expect(
      sanitizeInlineHtml('<a href="java&#x09;script:alert(1)">tabbed</a>'),
    ).toBe('tabbed')
    expect(
      sanitizeInlineHtml(
        '<a title="href=https://safe.example" href="javascript:alert(1)">smuggled</a>',
      ),
    ).toBe('smuggled')
  })

  it('strips extra attributes on valid links, drops orphan closing tags, and closes unclosed links', () => {
    expect(
      sanitizeInlineHtml('<a href="https://goalkeep.org" target="_blank" onclick="x()">Link</a>'),
    ).toBe('<a href="https://goalkeep.org">Link</a>')
    expect(sanitizeInlineHtml('stray</a> text')).toBe('stray text')
    expect(sanitizeInlineHtml('<a href="/about">unclosed')).toBe('<a href="/about">unclosed</a>')
    expect(sanitizeInlineHtml('hello <script src=x')).toBe('hello ')
  })
})

describe('validateMediaUpload', () => {
  it('accepts supported image formats up to MAX_MEDIA_BYTES', () => {
    const res = validateMediaUpload({
      filename: 'team/photo.webp',
      contentType: 'image/webp; charset=binary',
      sizeBytes: MAX_MEDIA_BYTES,
    })
    expect(res).toEqual({
      ok: true,
      value: { filename: 'team_photo.webp', contentType: 'image/webp', sizeBytes: MAX_MEDIA_BYTES },
    })

    expect(
      validateMediaUpload({
        filename: 'logo.svg',
        contentType: 'image/svg+xml',
        sizeBytes: 1024,
      }).ok,
    ).toBe(true)
  })

  it('rejects oversized files, empty files, bad filenames, and unsupported MIME types', () => {
    const tooBig = validateMediaUpload({
      filename: 'huge.png',
      contentType: 'image/png',
      sizeBytes: MAX_MEDIA_BYTES + 1,
    })
    expect(tooBig.ok).toBe(false)
    if (!tooBig.ok) expect(tooBig.errors.sizeBytes).toBeDefined()

    const badMime = validateMediaUpload({
      filename: 'doc.html',
      contentType: 'text/html',
      sizeBytes: 100,
    })
    expect(badMime.ok).toBe(false)
    if (!badMime.ok) expect(badMime.errors.contentType).toBeDefined()

    const empty = validateMediaUpload({
      filename: '   ',
      contentType: 'image/jpeg',
      sizeBytes: 0,
    })
    expect(empty.ok).toBe(false)
    if (!empty.ok) {
      expect(empty.errors.filename).toBeDefined()
      expect(empty.errors.sizeBytes).toBeDefined()
    }
  })
})

describe('parsePartnerInput', () => {
  it('parses valid partner payloads', () => {
    const res = parsePartnerInput({
      name: '  Dost Education ',
      kind: 'org',
      logoUrl: '/api/media/logo-1',
      sortOrder: 3,
      visible: true,
    })
    expect(res).toEqual({
      ok: true,
      value: {
        id: undefined,
        name: 'Dost Education',
        kind: 'org',
        logoUrl: '/api/media/logo-1',
        sortOrder: 3,
        visible: true,
      },
    })
  })

  it('rejects missing fields, invalid kind, and unsafe logo URLs', () => {
    const res = parsePartnerInput({
      name: '',
      kind: 'unknown',
      logoUrl: 'javascript:alert(1)',
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.name).toBeDefined()
      expect(res.errors.kind).toBeDefined()
      expect(res.errors.logoUrl).toBeDefined()
    }
  })
})

describe('parseTeamMemberInput', () => {
  it('parses valid team member with default photo position and tone', () => {
    const res = parseTeamMemberInput({
      id: 4,
      name: 'Asha Rao',
      role: 'Data Analyst',
      bio: 'Helps teams turn scattered data into decisions.',
      photoUrl: '/design/team-asha.webp',
    })
    expect(res).toEqual({
      ok: true,
      value: {
        id: 4,
        name: 'Asha Rao',
        role: 'Data Analyst',
        bio: 'Helps teams turn scattered data into decisions.',
        photoUrl: '/design/team-asha.webp',
        photoPosition: '50% 30%',
        tone: 'gold',
        sortOrder: 0,
        visible: true,
      },
    })
  })

  it('rejects invalid tone, photo position, and unsafe URL', () => {
    const res = parseTeamMemberInput({
      name: 'Asha',
      role: 'Analyst',
      bio: 'Bio',
      photoUrl: 'data:image/png;base64,AAA',
      photoPosition: '50% 30%; background:url(x)',
      tone: 'purple',
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.photoUrl).toBeDefined()
      expect(res.errors.photoPosition).toBeDefined()
      expect(res.errors.tone).toBeDefined()
    }
  })
})

describe('parseBannerItemInput', () => {
  it('accepts banner text with or without a link', () => {
    expect(
      parseBannerItemInput({
        text: 'Kickstarter 3.0 applications are open.',
        linkLabel: 'Apply now',
        linkUrl: '/programs/kickstarter',
        enabled: true,
      }),
    ).toEqual({
      ok: true,
      value: {
        id: undefined,
        text: 'Kickstarter 3.0 applications are open.',
        linkLabel: 'Apply now',
        linkUrl: '/programs/kickstarter',
        enabled: true,
        sortOrder: 0,
      },
    })

    expect(parseBannerItemInput({ text: 'Office closed on Friday.' }).ok).toBe(true)
  })

  it('requires a safe linkUrl when linkLabel is provided', () => {
    const missingUrl = parseBannerItemInput({
      text: 'Announcement',
      linkLabel: 'Read more',
      linkUrl: '',
    })
    expect(missingUrl.ok).toBe(false)
    if (!missingUrl.ok) expect(missingUrl.errors.linkUrl).toBeDefined()

    const unsafeUrl = parseBannerItemInput({
      text: 'Announcement',
      linkLabel: 'Read more',
      linkUrl: 'javascript:void(0)',
    })
    expect(unsafeUrl.ok).toBe(false)
    if (!unsafeUrl.ok) expect(unsafeUrl.errors.linkUrl).toBeDefined()
  })
})

describe('parseProgramDateInput', () => {
  it('parses valid program date with optional ISO deadline and hash applyUrl', () => {
    const res = parseProgramDateInput({
      programKey: 'data-literacy',
      programName: 'Data Literacy Program',
      cohortLabel: 'January 2027',
      deadlineDate: '2026-12-15',
      glanceText: 'Begins January 2027. Register your interest now.',
      primaryCtaLabel: 'Register your interest',
      applyUrl: '#contact',
      applicationsOpen: true,
    })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.value.deadlineDate).toBe('2026-12-15')
  })

  it('rejects impossible calendar dates and unsafe applyUrl', () => {
    const res = parseProgramDateInput({
      programKey: 'kickstarter',
      programName: 'Kickstarter 3.0',
      cohortLabel: 'January 2027',
      deadlineDate: '2026-02-30',
      glanceText: 'Glance',
      primaryCtaLabel: 'Apply',
      applyUrl: 'javascript:alert(1)',
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.deadlineDate).toBeDefined()
      expect(res.errors.applyUrl).toBeDefined()
    }
  })
})

describe('parseEditionInput', () => {
  it('sanitizes headline HTML and validates colors and archive URLs', () => {
    const res = parseEditionInput({
      editionKey: '2026-11',
      month: 'November 2026',
      headline: 'Making data <em onclick="evil()">useful</em><script>x()</script>',
      lead: 'Lead copy here.',
      excerpt: 'Excerpt copy here.',
      coverUrl: '/api/media/cover-1',
      coverAlt: 'Cover illustration',
      buttonBg: '#2F4A92',
      buttonFg: '#FFFFFF',
      imageSide: 'right',
      archiveNonprofitUrl: 'https://mailchi.mp/goalkeep/nov-np',
      archiveFunderUrl: 'https://mailchi.mp/goalkeep/nov-funder',
    })
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.headline).toBe('Making data <em>useful</em>')
      expect(res.value.coverWidth).toBe(1600)
      expect(res.value.coverHeight).toBe(1073)
    }
  })

  it('rejects invalid hex colors, image side, and archive links', () => {
    const res = parseEditionInput({
      editionKey: '2026-11',
      month: 'November 2026',
      headline: 'Headline',
      lead: 'Lead',
      excerpt: 'Excerpt',
      coverUrl: '/design/cover.webp',
      coverAlt: 'Alt',
      buttonBg: 'red',
      buttonFg: '#123',
      imageSide: 'center',
      archiveNonprofitUrl: 'not-a-url',
      archiveFunderUrl: 'javascript:alert(1)',
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.buttonBg).toBeDefined()
      expect(res.errors.buttonFg).toBeDefined()
      expect(res.errors.imageSide).toBeDefined()
      expect(res.errors.archiveNonprofitUrl).toBeDefined()
      expect(res.errors.archiveFunderUrl).toBeDefined()
    }
  })
})

describe('parseCaseStudyInput', () => {
  const validStudy = {
    slug: 'sunrise-trust',
    org: 'Sunrise Trust',
    audience: 'np',
    service: 'Impact and measurement strategy',
    sectorTags: ['edu', 'health', 'edu'],
    readTime: 5,
    headlineLead: 'How Sunrise Trust aligned five programmes',
    headlineEm: 'around one shared framework',
    intro: 'Introductory overview of the engagement.',
    card: {
      title: 'One framework across five programmes',
      summary: 'A shared set of indicators now anchors monthly reviews.',
      stat: { value: '12', label: 'core indicators agreed' },
      cover: { kind: 'photo', src: '/design/cover.webp', alt: 'Team workshop' },
    },
    hero: { kind: 'stat' },
    background: {
      aside: { kind: 'panel', quote: 'Clarity came before dashboards.' },
      paragraphs: ['Sunrise Trust works across three districts.'],
      points: [{ lead: 'Fragmented sheets:', text: 'Each centre tracked differently.' }],
    },
    steps: [
      {
        title: '1. Discovery',
        body: 'Spoke with field teams.',
        image: { kind: 'placeholder', label: 'Workshop photo coming soon' },
      },
    ],
    outcomes: {
      lead: 'By the end of the project:',
      cards: [{ tone: 'teal', title: 'Shared language', items: ['12 indicators adopted'] }],
    },
    reinforced: ['Alignment unlocks simpler tools.'],
    testimonial: {
      quote: 'This changed how we run monthly reviews.',
      name: 'Meera Nair',
      role: 'Director, Sunrise Trust',
      photo: { src: '/design/meera.webp', alt: 'Meera Nair' },
      size: 26,
    },
  }

  it('parses a complete case study and deduplicates sector tags', () => {
    const res = parseCaseStudyInput(validStudy)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.sectorTags).toEqual(['edu', 'health'])
      expect(res.value.slug).toBe('sunrise-trust')
      expect(res.value.testimonial?.name).toBe('Meera Nair')
    }
  })

  it('accepts custom sector tags, folding built-in labels to their code and dropping duplicates', () => {
    const res = parseCaseStudyInput({ ...validStudy, sectorTags: ['  Climate   action ', 'education', 'climate action', 'edu'] })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.value.sectorTags).toEqual(['Climate action', 'edu'])
  })

  it('reports field-level errors on invalid sectors, outcomes, and image URLs', () => {
    const res = parseCaseStudyInput({
      ...validStudy,
      audience: 'bad',
      sectorTags: [],
      steps: [],
      outcomes: {
        lead: 'Lead',
        cards: [{ tone: 'coral', title: 'Bad tone', items: [] }],
      },
      card: {
        ...validStudy.card,
        cover: { kind: 'photo', src: 'javascript:alert(1)', alt: 'Bad' },
      },
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.audience).toBeDefined()
      expect(res.errors.sectorTags).toBeDefined()
      expect(res.errors.steps).toBeDefined()
      expect(res.errors['outcomes.cards.0.tone']).toBeDefined()
      expect(res.errors['outcomes.cards.0.items']).toBeDefined()
      expect(res.errors['card.cover.src']).toBeDefined()
    }
  })
})

describe('parseBlogPostInput', () => {
  const validPost = {
    title: 'Which way does your data travel?',
    standfirst: 'Most nonprofits have a circulation problem, not a collection problem.',
    categoryLabel: 'Data culture',
    categoryTone: 'teal',
    author: {
      name: 'Manije Kelkar',
      role: 'Founder & Director',
      photo: '/design/manije.webp',
      bio: 'Founded Goalkeep in 2020.',
    },
    hero: {
      src: '/design/hero.webp',
      alt: 'Workshop session',
      caption: 'Field team reviewing dashboard',
      objectPosition: '50% 50%',
    },
    body: [
      {
        type: 'paragraph',
        html: 'Data should <em onclick="bad()">circulate</em> <a href="https://idronline.org">back</a><script>evil()</script>.',
      },
      { type: 'heading', text: 'Why it matters' },
      { type: 'image', src: '/api/media/chart-1', alt: 'Flow diagram', caption: 'Two-way flow' },
      { type: 'diagram', id: 'extraction-circulation' },
      {
        type: 'reading',
        label: 'Further reading',
        items: [{ href: 'https://idronline.org/article', title: 'IDR piece', source: 'IDR' }],
      },
    ],
    related: [],
  }

  it('auto-generates slug and meta defaults, sanitizes paragraph HTML, and accepts image blocks', () => {
    const res = parseBlogPostInput(validPost)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.slug).toBe('which-way-does-your-data-travel')
      expect(res.value.metaTitle).toBe('Which way does your data travel? | Goalkeep')
      expect(res.value.metaDescription).toBe(validPost.standfirst)
      expect(res.value.body[0]).toEqual({
        type: 'paragraph',
        html: 'Data should <em>circulate</em> <a href="https://idronline.org">back</a>.',
      })
      expect(res.value.body[2]).toEqual({
        type: 'image',
        src: '/api/media/chart-1',
        alt: 'Flow diagram',
        caption: 'Two-way flow',
      })
    }
  })

  it('rejects unsupported blocks, unsafe URLs in reading/image blocks, and empty bodies', () => {
    const res = parseBlogPostInput({
      ...validPost,
      body: [
        { type: 'image', src: 'javascript:alert(1)', alt: 'Bad' },
        {
          type: 'reading',
          label: 'Links',
          items: [{ href: 'data:text/html,hi', title: 'Bad', source: 'X' }],
        },
        { type: 'unknown', foo: 'bar' },
      ],
    })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors['body.0.src']).toBeDefined()
      expect(res.errors['body.1.items.0.href']).toBeDefined()
      expect(res.errors['body.2']).toBeDefined()
    }

    const emptyBody = parseBlogPostInput({ ...validPost, body: [] })
    expect(emptyBody.ok).toBe(false)
    if (!emptyBody.ok) expect(emptyBody.errors.body).toBeDefined()
  })

  it('accepts and sanitizes richtext blog blocks', () => {
    const res = parseBlogPostInput({
      ...validPost,
      body: [
        {
          type: 'richtext',
          html: '<h2>Section</h2><p>Hello <strong>world</strong> <a href="https://goalkeep.org" onclick="evil()">link</a></p><script>alert(1)</script><table><thead><tr><th colspan="2">Metric</th></tr></thead><tbody><tr><td>A</td><td>B</td></tr></tbody></table><figure><img src="/design/hero.webp" alt="Hero" onerror="bad()"><figcaption>Cap</figcaption></figure><div class="dc-blog-callout evil">Note</div>',
          docJson: JSON.stringify([{ type: 'h2', children: [{ text: 'Section' }] }]),
        },
      ],
    })
    expect(res.ok).toBe(true)
    if (res.ok) {
      const block = res.value.body[0]
      expect(block.type).toBe('richtext')
      if (block.type === 'richtext') {
        expect(block.html).not.toContain('<script>')
        expect(block.html).not.toContain('onclick')
        expect(block.html).not.toContain('onerror')
        expect(block.html).toContain('<th colspan="2">Metric</th>')
        expect(block.html).toContain('<div class="dc-blog-callout">Note</div>')
        expect(block.html).toContain('<img src="/design/hero.webp" alt="Hero" loading="lazy">')
        expect(block.docJson).toBe(JSON.stringify([{ type: 'h2', children: [{ text: 'Section' }] }]))
      }
    }
  })
})

describe('sanitizeRichHtml', () => {
  it('drops unsafe links/images and preserves allowed semantic structure', () => {
    expect(
      sanitizeRichHtml(
        '<h3>Sub</h3><ul><li>One</li></ul><blockquote>Quote</blockquote><img src="javascript:alert(1)" alt="x"><a href="javascript:alert(1)">Bad</a>',
      ),
    ).toBe('<h3>Sub</h3><ul><li>One</li></ul><blockquote>Quote</blockquote>Bad')
  })
})

describe('parseNotificationEmail', () => {
  it('accepts blank, single, or comma-separated emails and deduplicates them', () => {
    expect(parseNotificationEmail('')).toEqual({ ok: true, value: '' })
    expect(parseNotificationEmail(' Aditya@Goalkeep.org , team@goalkeep.net, aditya@goalkeep.org ')).toEqual({
      ok: true,
      value: 'aditya@goalkeep.org, team@goalkeep.net',
    })
  })

  it('rejects malformed addresses', () => {
    const bad = parseNotificationEmail('good@goalkeep.org, not-an-email')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.errors.notificationEmail).toContain('not-an-email')
  })
})

describe('parseAnalyticsSettings', () => {
  it('accepts blank or valid GA4 and LinkedIn Insight Tag IDs', () => {
    expect(parseAnalyticsSettings({ gaMeasurementId: '', linkedinPartnerId: '' })).toEqual({
      ok: true,
      value: { gaMeasurementId: '', linkedinPartnerId: '' },
    })
    expect(
      parseAnalyticsSettings({ gaMeasurementId: 'g-ab12cd34ef', linkedinPartnerId: '7654321' }),
    ).toEqual({
      ok: true,
      value: { gaMeasurementId: 'G-AB12CD34EF', linkedinPartnerId: '7654321' },
    })
    expect(
      parseAnalyticsSettings({ gaMeasurementId: 'gtm-tjmjvp7w', linkedinPartnerId: '' }),
    ).toEqual({
      ok: true,
      value: { gaMeasurementId: 'GTM-TJMJVP7W', linkedinPartnerId: '' },
    })
  })

  it('rejects malformed or script-injected IDs', () => {
    const bad = parseAnalyticsSettings({
      gaMeasurementId: 'G-123"><script>',
      linkedinPartnerId: 'abc123',
    })
    expect(bad.ok).toBe(false)
    if (!bad.ok) {
      expect(bad.errors.gaMeasurementId).toBeDefined()
      expect(bad.errors.linkedinPartnerId).toBeDefined()
    }
  })
})

describe('case study rich stat line & program badge', () => {
  it('accepts free-form boldable stat text without requiring split value/label', () => {
    const res = parseCaseStudyInput({
      slug: 'freeform-stat',
      org: 'Example Org',
      audience: 'np',
      service: 'Impact',
      sectorTags: ['edu'],
      headlineLead: 'Lead',
      headlineEm: 'Em',
      intro: 'Intro',
      card: {
        title: 'Title',
        summary: 'Summary',
        stat: { value: '', label: '', text: 'Cut reporting time by <strong>50%</strong><script>x()</script>' },
        cover: { kind: 'stat' },
      },
      hero: { kind: 'stat' },
      background: { aside: { kind: 'panel', quote: 'Quote' }, paragraphs: ['P'], points: [] },
      steps: [{ title: 'Step', body: 'Body', image: { kind: 'placeholder', label: 'Soon' } }],
      outcomes: { lead: 'Lead', cards: [{ tone: 'blue', title: 'Card', items: ['Item'] }] },
      reinforced: ['Takeaway'],
    })
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.card.stat.text).toBe('Cut reporting time by <strong>50%</strong>')
    }
  })

  it('formats program badge with application deadline when set and supports custom override', () => {
    expect(formatReadableDate('2026-12-20')).toBe('20 December 2026')
    expect(
      defaultProgramBadge({
        programName: 'Kickstarter 3.0',
        cohortLabel: 'January 2027',
        deadlineDate: '2026-12-20',
      }),
    ).toBe('Kickstarter 3.0 · Apply by 20 December 2026')
    expect(
      programBadge({
        programName: 'Kickstarter 3.0',
        cohortLabel: 'January 2027',
        deadlineDate: '2026-12-20',
        heroBadge: 'Applications close 20 Dec 2026',
      }),
    ).toBe('Applications close 20 Dec 2026')
  })
})
