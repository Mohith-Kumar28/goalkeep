import { createServerFn } from '@tanstack/react-start'
import type { Person } from '@/content/design/about'
import type { Article } from '@/content/design/blog'
import type { CaseStudy } from '@/content/design/case-studies'
import type { Edition } from '@/content/design/newsletter'
import type { PartnerLogo } from '@/content/types'
import {
  queryPublicBlogPostBySlug,
  queryPublicBlogPosts,
  queryPublicCaseStudies,
  queryPublicCaseStudyBySlug,
  queryPublicNewsletterEditions,
  queryPublicPartnerGroups,
  queryPublicProgramDates,
  queryPublicSiteConfig,
  queryPublicTeam,
} from './queries'
import type { CmsProgramDate, CmsSiteConfig } from './types'

const getDb = async () => (await import('cloudflare:workers')).env.DB

export const getSiteConfig = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CmsSiteConfig> => {
    const { env } = await import('cloudflare:workers')
    return queryPublicSiteConfig(env.DB, {
      gaMeasurementId: env.GA_MEASUREMENT_ID,
      linkedinPartnerId: env.LINKEDIN_PARTNER_ID,
    })
  },
)

export type HomeContent = {
  partnerGroups: Array<{ label: string; logos: Array<PartnerLogo> }>
  featuredCaseStudies: Array<CaseStudy>
}

export const getHomeContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<HomeContent> => {
    const db = await getDb()
    const [partnerGroups, studies] = await Promise.all([
      queryPublicPartnerGroups(db),
      queryPublicCaseStudies(db),
    ])
    const featured = studies.filter((study) => study.featuredOnHome)
    const chosen = featured.length > 0 ? featured : studies.slice(0, 4)
    return {
      partnerGroups,
      featuredCaseStudies: chosen.map(({ featuredOnHome: _featured, ...study }) => study),
    }
  },
)

export type AboutContent = {
  team: Array<Person>
  partnerGroups: Array<{ label: string; logos: Array<PartnerLogo> }>
}

export const getAboutContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AboutContent> => {
    const db = await getDb()
    const [team, partnerGroups] = await Promise.all([
      queryPublicTeam(db),
      queryPublicPartnerGroups(db),
    ])
    return { team, partnerGroups }
  },
)

export const getCaseStudiesContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CaseStudy>> => {
    const studies = await queryPublicCaseStudies(await getDb())
    return studies.map(({ featuredOnHome: _featured, ...study }) => study)
  },
)

export type CaseStudyDetailContent = {
  study: CaseStudy | null
  others: Array<CaseStudy>
}

export const getCaseStudyContent = createServerFn({ method: 'GET' })
  .validator((input: { slug: string }) => ({
    slug: typeof input.slug === 'string' ? input.slug.trim().slice(0, 140) : '',
  }))
  .handler(async ({ data }): Promise<CaseStudyDetailContent> => {
    const db = await getDb()
    const [study, all] = await Promise.all([
      queryPublicCaseStudyBySlug(db, data.slug),
      queryPublicCaseStudies(db),
    ])
    const others = all
      .filter((item) => item.slug !== data.slug)
      .map(({ featuredOnHome: _featured, ...item }) => item)
    return { study, others }
  })

export const getBlogListContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<Article>> => queryPublicBlogPosts(await getDb()),
)

export const getBlogPostContent = createServerFn({ method: 'GET' })
  .validator((input: { slug: string }) => ({
    slug: typeof input.slug === 'string' ? input.slug.trim().slice(0, 140) : '',
  }))
  .handler(async ({ data }): Promise<Article | null> =>
    queryPublicBlogPostBySlug(await getDb(), data.slug),
  )

export const getNewsletterContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ editions: Array<Edition> }> => ({
    editions: await queryPublicNewsletterEditions(await getDb()),
  }),
)

export const getProgramDatesContent = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Record<string, CmsProgramDate>> => queryPublicProgramDates(await getDb()),
)
