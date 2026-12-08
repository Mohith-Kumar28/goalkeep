import {
  BookOpen,
  Building2,
  CalendarClock,
  FileText,
  Megaphone,
  Newspaper,
  Users,
} from "lucide-react"
import type { CmsCounts, CmsSectionId } from "@/server/cms/types"

export const cmsSectionIcons = {
  banner: Megaphone,
  dates: CalendarClock,
  partners: Building2,
  team: Users,
  editions: Newspaper,
  "case-studies": BookOpen,
  blog: FileText,
} satisfies Record<CmsSectionId, unknown>

export const cmsSectionRoutes = {
  banner: "/admin/cms/banner",
  dates: "/admin/cms/dates",
  partners: "/admin/cms/partners",
  team: "/admin/cms/team",
  editions: "/admin/cms/editions",
  "case-studies": "/admin/cms/case-studies",
  blog: "/admin/cms/blog",
} as const satisfies Record<CmsSectionId, string>

export function cmsBadgeCount(id: CmsSectionId, cms: CmsCounts): number {
  switch (id) {
    case "banner":
      return cms.banner.active
    case "dates":
      return cms.dates.total
    case "partners":
      return cms.partners.visible
    case "team":
      return cms.team.visible
    case "editions":
      return cms.editions.published
    case "case-studies":
      return cms.caseStudies.published
    case "blog":
      return cms.blog.published
  }
}

export function cmsSummaryLine(id: CmsSectionId, cms: CmsCounts): { headline: string; detail: string; tone?: string } {
  switch (id) {
    case "banner":
      return cms.banner.active > 0
        ? {
            headline: `${cms.banner.active} active`,
            detail: `${cms.banner.total} total ${cms.banner.total === 1 ? "item" : "items"} · ${cms.banner.active > 1 ? "Scrolling ticker" : "Static strip"}`,
            tone: "teal",
          }
        : {
            headline: "Banner off",
            detail: `${cms.banner.total} saved ${cms.banner.total === 1 ? "item" : "items"} · Enable one to display`,
          }
    case "dates":
      return {
        headline: `${cms.dates.open} of ${cms.dates.total} open`,
        detail: "Kickstarter & Data Literacy cohort dates",
        tone: cms.dates.open > 0 ? "teal" : undefined,
      }
    case "partners":
      return {
        headline: `${cms.partners.visible} visible`,
        detail: `${cms.partners.total} total logos in library`,
      }
    case "team":
      return {
        headline: `${cms.team.visible} visible`,
        detail: `${cms.team.total} total team ${cms.team.total === 1 ? "profile" : "profiles"}`,
      }
    case "editions":
      return {
        headline: `${cms.editions.published} published`,
        detail: `${cms.editions.total} total ${cms.editions.total === 1 ? "edition" : "editions"} of The Keep-Up`,
      }
    case "case-studies":
      return {
        headline: `${cms.caseStudies.published} published`,
        detail: `${cms.caseStudies.total} total partner ${cms.caseStudies.total === 1 ? "story" : "stories"}`,
      }
    case "blog":
      return {
        headline: cms.blogLive ? "Blog live" : "Blog hidden",
        detail: `${cms.blog.published} published of ${cms.blog.total} ${cms.blog.total === 1 ? "post" : "posts"}`,
        tone: cms.blogLive ? "teal" : "gold",
      }
  }
}
