import type { Article, RelatedPost } from '@/content/design/blog'
import { caseStudyHref } from '@/content/design/case-studies'
import type { CaseStudy } from '@/content/design/case-studies'

export const blogPostHref = (slug: string) => `/resources/blog/${slug}`

export function blogPostCard(post: Article): RelatedPost {
  return {
    title: post.title,
    tag: post.category,
    readTime: post.readTime,
    photo: { src: post.hero.src, alt: post.hero.alt },
    href: blogPostHref(post.slug),
  }
}

export function caseStudyCard(study: CaseStudy): RelatedPost {
  const photo = [study.card.cover, study.hero, ...study.steps.map((step) => step.image)].find(
    (image) => image.kind === 'photo',
  )
  return {
    title: study.card.title || study.org,
    tag: { label: 'Case study', tone: 'gold' },
    readTime: `${study.readTime} min read`,
    photo: photo?.kind === 'photo' ? { src: photo.src, alt: photo.alt } : { src: '', alt: '' },
    href: caseStudyHref(study.slug),
  }
}

/**
 * Swaps each stored card for the live post or case study it links to, so a renamed post
 * shows its new title and an unpublished one drops out. Cards linking elsewhere stay as saved.
 */
export function refreshRelated(related: ReadonlyArray<RelatedPost>, live: ReadonlyArray<RelatedPost>): Array<RelatedPost> {
  const byHref = new Map(live.map((card) => [card.href, card]))
  const isInternal = (href: string) => href.startsWith(blogPostHref('')) || href.startsWith(caseStudyHref(''))
  return related.flatMap((card) => {
    if (!card.href || !isInternal(card.href)) return [card]
    const current = byHref.get(card.href)
    return current ? [current] : []
  })
}
