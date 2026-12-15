import { createServerFn } from '@tanstack/react-start'
import { requireAdmin } from '../admin/auth'
import {
  deleteBannerItem,
  deleteBlogPost,
  deleteCaseStudy,
  deleteEdition,
  deleteMedia,
  deletePartner,
  deleteTeamMember,
  getAnalyticsSettings,
  getBlogPostById,
  getCaseStudyById,
  getCounts,
  getNotificationEmail,
  getSiteSettings,
  listBannerItems,
  listBlogPosts,
  listCaseStudies,
  listEditions,
  listMedia,
  listPartners,
  listProgramDates,
  listRelatedOptions,
  listTeamMembers,
  reorderBannerItems,
  reorderBlogPosts,
  reorderCaseStudies,
  reorderEditions,
  reorderPartners,
  reorderTeamMembers,
  saveAnalyticsSettings,
  saveBannerItem,
  saveBlogPost,
  saveCaseStudy,
  saveEdition,
  saveNotificationEmail,
  savePartner,
  saveProgramDate,
  saveSiteSettings,
  saveTeamMember,
} from './queries'
import type {
  CmsAnalyticsSettings,
  CmsBannerItem,
  CmsBlogPost,
  CmsCaseStudy,
  CmsCounts,
  CmsMediaItem,
  CmsNewsletterEdition,
  CmsNotificationSettings,
  CmsPartner,
  CmsProgramDate,
  CmsSiteSettings,
  CmsTeamMember,
  SaveResult,
} from './types'

const getDb = async () => (await import('cloudflare:workers')).env.DB

function parsePositiveId(value: unknown): number {
  const id = Number(value)
  if (!Number.isInteger(id) || id < 1) throw new Error('Unknown record.')
  return id
}

function parseIdList(value: unknown): Array<number> {
  if (!Array.isArray(value)) throw new Error('Invalid order list.')
  return value.map(parsePositiveId)
}

function parseMediaId(value: unknown): string {
  const id = typeof value === 'string' ? value.trim() : ''
  if (!id || id.length > 100) throw new Error('Invalid media ID.')
  return id
}

// --- Overview & site settings ---

export const cmsCounts = createServerFn({ method: 'GET' }).handler(async (): Promise<CmsCounts> => {
  await requireAdmin()
  return getCounts(await getDb())
})

export const adminGetSiteSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CmsSiteSettings> => {
    await requireAdmin()
    return getSiteSettings(await getDb())
  },
)

export const adminSaveSiteSettings = createServerFn({ method: 'POST' })
  .validator((input: { blogLive: boolean }) => ({ blogLive: Boolean(input.blogLive) }))
  .handler(async ({ data }): Promise<CmsSiteSettings> => {
    await requireAdmin()
    return saveSiteSettings(await getDb(), data)
  })

export const adminGetNotificationSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CmsNotificationSettings> => {
    await requireAdmin()
    const { env } = await import('cloudflare:workers')
    const notificationEmail = await getNotificationEmail(env.DB)
    return {
      notificationEmail,
      fallbackEmail: env.CONTACT_EMAIL_TO ?? '',
    }
  },
)

export const adminSaveNotificationEmail = createServerFn({ method: 'POST' })
  .validator((input: { notificationEmail: string }) => ({
    notificationEmail: typeof input.notificationEmail === 'string' ? input.notificationEmail : '',
  }))
  .handler(async ({ data }): Promise<SaveResult<CmsNotificationSettings>> => {
    await requireAdmin()
    const { env } = await import('cloudflare:workers')
    const saved = await saveNotificationEmail(env.DB, data.notificationEmail)
    if (!saved.ok) return saved
    return {
      ok: true,
      item: {
        notificationEmail: saved.item.notificationEmail,
        fallbackEmail: env.CONTACT_EMAIL_TO ?? '',
      },
    }
  })

export const adminGetAnalyticsSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CmsAnalyticsSettings> => {
    await requireAdmin()
    const { env } = await import('cloudflare:workers')
    const current = await getAnalyticsSettings(env.DB)
    return {
      ...current,
      fallbackGaMeasurementId: env.GA_MEASUREMENT_ID ?? '',
      fallbackLinkedinPartnerId: env.LINKEDIN_PARTNER_ID ?? '',
    }
  },
)

export const adminSaveAnalyticsSettings = createServerFn({ method: 'POST' })
  .validator((input: { gaMeasurementId: string; linkedinPartnerId: string }) => ({
    gaMeasurementId: typeof input.gaMeasurementId === 'string' ? input.gaMeasurementId : '',
    linkedinPartnerId: typeof input.linkedinPartnerId === 'string' ? input.linkedinPartnerId : '',
  }))
  .handler(async ({ data }): Promise<SaveResult<CmsAnalyticsSettings>> => {
    await requireAdmin()
    const { env } = await import('cloudflare:workers')
    const saved = await saveAnalyticsSettings(env.DB, data)
    if (!saved.ok) return saved
    return {
      ok: true,
      item: {
        ...saved.item,
        fallbackGaMeasurementId: env.GA_MEASUREMENT_ID ?? '',
        fallbackLinkedinPartnerId: env.LINKEDIN_PARTNER_ID ?? '',
      },
    }
  })

// --- Announcement banner ---

export const adminListBannerItems = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsBannerItem>> => {
    await requireAdmin()
    return listBannerItems(await getDb())
  },
)

export const adminSaveBannerItem = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsBannerItem>> => {
    await requireAdmin()
    return saveBannerItem(await getDb(), data)
  })

export const adminDeleteBannerItem = createServerFn({ method: 'POST' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deleteBannerItem(await getDb(), data.id)
  })

export const adminReorderBannerItems = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<number> }) => ({ ids: parseIdList(input.ids) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await requireAdmin()
    return reorderBannerItems(await getDb(), data.ids)
  })

// --- Program dates ---

export const adminListProgramDates = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsProgramDate>> => {
    await requireAdmin()
    return listProgramDates(await getDb())
  },
)

export const adminSaveProgramDate = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsProgramDate>> => {
    await requireAdmin()
    return saveProgramDate(await getDb(), data)
  })

// --- Partner logos ---

export const adminListPartners = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsPartner>> => {
    await requireAdmin()
    return listPartners(await getDb())
  },
)

export const adminSavePartner = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsPartner>> => {
    await requireAdmin()
    return savePartner(await getDb(), data)
  })

export const adminDeletePartner = createServerFn({ method: 'POST' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deletePartner(await getDb(), data.id)
  })

export const adminReorderPartners = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<number> }) => ({ ids: parseIdList(input.ids) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await requireAdmin()
    return reorderPartners(await getDb(), data.ids)
  })

// --- Team members ---

export const adminListTeam = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsTeamMember>> => {
    await requireAdmin()
    return listTeamMembers(await getDb())
  },
)

export const adminSaveTeamMember = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsTeamMember>> => {
    await requireAdmin()
    return saveTeamMember(await getDb(), data)
  })

export const adminDeleteTeamMember = createServerFn({ method: 'POST' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deleteTeamMember(await getDb(), data.id)
  })

export const adminReorderTeam = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<number> }) => ({ ids: parseIdList(input.ids) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await requireAdmin()
    return reorderTeamMembers(await getDb(), data.ids)
  })

// --- Newsletter editions ---

export const adminListEditions = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsNewsletterEdition>> => {
    await requireAdmin()
    return listEditions(await getDb())
  },
)

export const adminSaveEdition = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsNewsletterEdition>> => {
    await requireAdmin()
    return saveEdition(await getDb(), data)
  })

export const adminDeleteEdition = createServerFn({ method: 'POST' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deleteEdition(await getDb(), data.id)
  })

export const adminReorderEditions = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<number> }) => ({ ids: parseIdList(input.ids) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await requireAdmin()
    return reorderEditions(await getDb(), data.ids)
  })

// --- Case studies ---

export const adminListCaseStudies = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsCaseStudy>> => {
    await requireAdmin()
    return listCaseStudies(await getDb())
  },
)

export const adminGetCaseStudy = createServerFn({ method: 'GET' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<CmsCaseStudy | null> => {
    await requireAdmin()
    return getCaseStudyById(await getDb(), data.id)
  })

export const adminSaveCaseStudy = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsCaseStudy>> => {
    await requireAdmin()
    return saveCaseStudy(await getDb(), data)
  })

export const adminDeleteCaseStudy = createServerFn({ method: 'POST' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deleteCaseStudy(await getDb(), data.id)
  })

export const adminReorderCaseStudies = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<number> }) => ({ ids: parseIdList(input.ids) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await requireAdmin()
    return reorderCaseStudies(await getDb(), data.ids)
  })

// --- Blog posts ---

export const adminListBlogPosts = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsBlogPost>> => {
    await requireAdmin()
    return listBlogPosts(await getDb())
  },
)

export const adminListRelatedOptions = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin()
  return listRelatedOptions(await getDb())
})

export const adminGetBlogPost = createServerFn({ method: 'GET' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<CmsBlogPost | null> => {
    await requireAdmin()
    return getBlogPostById(await getDb(), data.id)
  })

export const adminSaveBlogPost = createServerFn({ method: 'POST' })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<SaveResult<CmsBlogPost>> => {
    await requireAdmin()
    return saveBlogPost(await getDb(), data)
  })

export const adminDeleteBlogPost = createServerFn({ method: 'POST' })
  .validator((input: { id: number | string }) => ({ id: parsePositiveId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deleteBlogPost(await getDb(), data.id)
  })

export const adminReorderBlogPosts = createServerFn({ method: 'POST' })
  .validator((input: { ids: Array<number> }) => ({ ids: parseIdList(input.ids) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    await requireAdmin()
    return reorderBlogPosts(await getDb(), data.ids)
  })

// --- Media library ---

export const adminListMedia = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Array<CmsMediaItem>> => {
    await requireAdmin()
    return listMedia(await getDb())
  },
)

export const adminDeleteMedia = createServerFn({ method: 'POST' })
  .validator((input: { id: string }) => ({ id: parseMediaId(input.id) }))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    await requireAdmin()
    return deleteMedia(await getDb(), data.id)
  })
