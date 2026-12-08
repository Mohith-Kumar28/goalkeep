import type { CSSProperties } from 'react'
import { SiteLink } from '@/components/design/site-link'
import { banner } from '@/content/site'
import type { CmsBannerItem } from '@/server/cms/types'

const defaultItems: Array<CmsBannerItem> = banner.enabled
  ? [
      {
        id: 1,
        text: banner.text,
        linkLabel: banner.link.label,
        linkUrl: banner.link.to,
        enabled: true,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
      },
    ]
  : []

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

function BannerLink({
  href,
  label,
  tabIndex,
}: {
  href: string
  label: string
  tabIndex?: number
}) {
  if (isExternalUrl(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" tabIndex={tabIndex}>
        {label}
      </a>
    )
  }
  return (
    <SiteLink href={href} tabIndex={tabIndex}>
      {label}
    </SiteLink>
  )
}

export function AnnouncementBanner({ items }: { items?: Array<CmsBannerItem> }) {
  const active = (items ?? defaultItems).filter((item) => item.enabled)
  if (active.length === 0) return null

  if (active.length === 1) {
    const [item] = active
    return (
      <div className="dc-banner" role="region" aria-label="Announcement">
        <p className="dc-shell">
          {item.text}
          {item.linkLabel && item.linkUrl && (
            <>
              {' '}
              <BannerLink href={item.linkUrl} label={item.linkLabel} />
            </>
          )}
        </p>
      </div>
    )
  }

  const durationSeconds = Math.max(24, active.length * 14)

  return (
    <div className="dc-banner" role="region" aria-label="Announcements">
      <div className="dc-banner-ticker">
        <div
          className="dc-banner-track"
          style={{ '--banner-duration': `${durationSeconds}s` } as CSSProperties}
        >
          {[false, true].flatMap((duplicate) =>
            active.map((item) => (
              <span
                key={`${duplicate ? 'dup' : 'orig'}-${item.id}`}
                className="dc-banner-item"
                data-duplicate={duplicate ? 'true' : undefined}
                aria-hidden={duplicate || undefined}
              >
                <span>
                  {item.text}
                  {item.linkLabel && item.linkUrl && (
                    <>
                      {' '}
                      <BannerLink
                        href={item.linkUrl}
                        label={item.linkLabel}
                        tabIndex={duplicate ? -1 : undefined}
                      />
                    </>
                  )}
                </span>
                <span className="dc-banner-sep" aria-hidden="true" />
              </span>
            )),
          )}
        </div>
      </div>
    </div>
  )
}
