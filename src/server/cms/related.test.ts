import { describe, expect, it } from 'vitest'
import type { RelatedPost } from '@/content/design/blog'
import { refreshRelated } from './related'

const card = (title: string, href?: string): RelatedPost => ({
  title,
  tag: { label: 'Field note', tone: 'blue' },
  readTime: '5 min read',
  photo: { src: '/a.webp', alt: '' },
  ...(href ? { href } : {}),
})

describe('refreshRelated', () => {
  it('uses the live card, drops unpublished internal links, keeps external and unlinked cards', () => {
    const stored = [
      card('Old title', '/resources/blog/a'),
      card('Gone', '/resources/blog/deleted'),
      card('Study', '/case-studies/peepul'),
      card('Coming soon'),
      card('Elsewhere', 'https://example.org/post'),
    ]
    const live = [card('New title', '/resources/blog/a'), card('Peepul', '/case-studies/peepul')]
    expect(refreshRelated(stored, live).map((c) => c.title)).toEqual(['New title', 'Peepul', 'Coming soon', 'Elsewhere'])
  })
})
