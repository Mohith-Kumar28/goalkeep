import { ArrowIcon, ContactBand, Cta, DesignHero, DesignPage, ExploreMore, ctaClass } from '@/components/design'
import { SiteLink } from '@/components/design/site-link'
import { literacyContent } from '@/content/design/literacy'
import { programBadge } from '@/server/cms/types'
import type { CmsProgramDate } from '@/server/cms/types'
import '@/styles/design-literacy.css'
import '@/styles/design-programs.css'
import { AiSection } from './ai-section'
import { ChangeSection } from './change-section'
import { EvidenceSection } from './evidence-section'
import { FaqSection } from './faq-section'
import { GlanceStrip } from './glance-strip'
import { CalendarBadgeIcon } from './icons'
import { Rich } from './rich'
import { SkillsSection } from './skills-section'
import { WhoSection } from './who-section'
import { WhySection } from './why-section'

const { hero, contact, explore } = literacyContent

export function LiteracyPage({
  dates,
  kickstarterName,
}: {
  dates?: CmsProgramDate
  kickstarterName?: string
} = {}) {
  const badgeText = dates ? programBadge(dates) : hero.badge
  const primaryLabel = dates?.primaryCtaLabel || hero.primary
  const applyUrl = dates?.applyUrl ? dates.applyUrl.trim() : '#contact'
  const isExternalApply = /^https?:\/\//i.test(applyUrl)
  const isRouteApply = applyUrl.startsWith('/')
  const contactCtas = contact.ctas.map((label, index) =>
    index === 0
      ? isExternalApply || isRouteApply
        ? { label: primaryLabel, href: applyUrl }
        : { label: primaryLabel }
      : { label },
  )
  const exploreCards = explore.map((card, index) =>
    index === 0 && kickstarterName ? { ...card, title: kickstarterName } : card,
  )

  return (
    <DesignPage service={literacyContent.service}>
      <DesignHero
        headline={<Rich html={hero.headline} />}
        lead={hero.lead}
        badge={
          <>
            <CalendarBadgeIcon />
            {badgeText}
          </>
        }
        actions={
          <>
            {isExternalApply ? (
              <a
                href={applyUrl}
                className={ctaClass('accent')}
                target="_blank"
                rel="noopener noreferrer"
              >
                {primaryLabel}
                <ArrowIcon />
              </a>
            ) : isRouteApply ? (
              <SiteLink href={applyUrl} className={ctaClass('accent')}>
                {primaryLabel}
                <ArrowIcon />
              </SiteLink>
            ) : (
              <Cta intent={primaryLabel} arrow>
                {primaryLabel}
              </Cta>
            )}
            <Cta variant="secondary" intent={hero.secondary}>
              {hero.secondary}
            </Cta>
          </>
        }
        paddingTop={76}
        actionsMarginTop={20}
        photos={hero.photos}
        carouselLabel={hero.carouselLabel}
      />
      <GlanceStrip dates={dates} />
      <WhySection />
      <WhoSection />
      <SkillsSection dates={dates} />
      <AiSection />
      <ChangeSection />
      <EvidenceSection />
      <FaqSection />
      <ContactBand
        heading={<Rich html={contact.heading} />}
        body={contact.body}
        ctas={contactCtas}
        headingMaxWidth="22ch"
        paddingY={52}
      />
      <div className="dc-literacy-explore">
        <ExploreMore cards={exploreCards} />
      </div>
    </DesignPage>
  )
}
