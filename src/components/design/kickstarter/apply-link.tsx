import type { ReactNode } from "react"
import { useContactForm } from "../contact-form"
import { SiteLink } from "../site-link"
import { kickstarter } from "@/content/design/kickstarter"
import type { CmsProgramDate } from "@/server/cms/types"

export function ApplyLink({
  className,
  label,
  dates,
  children,
}: {
  className: string
  label: string
  dates?: CmsProgramDate
  children: ReactNode
}) {
  const form = useContactForm()
  const applyUrl = dates?.applyUrl || kickstarter.applyUrl
  if (applyUrl.startsWith("#")) {
    return (
      <a href={applyUrl} className={className} onClick={() => form.open(label)}>
        {children}
      </a>
    )
  }
  if (/^https?:\/\//i.test(applyUrl)) {
    return (
      <a
        href={applyUrl}
        className={className}
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    )
  }
  return (
    <SiteLink href={applyUrl} className={className}>
      {children}
    </SiteLink>
  )
}
