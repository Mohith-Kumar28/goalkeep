import {
  ArrowIcon,
  Cta,
  ContactBand,
  DesignHero,
  DesignPage,
  CaseStudyCards,
  ExploreMore,
  ctaClass,
} from '@/components/design'
import { kickstarter } from '@/content/design/kickstarter'
import { programBadge } from '@/server/cms/types'
import type { CmsProgramDate } from '@/server/cms/types'
import '@/styles/design-kickstarter.css'
import '@/styles/design-programs.css'
import { ApplyLink } from './apply-link'
import { ChangeBand } from './change-band'
import { FitBand } from './fit-band'
import { Glance } from './glance'
import { Rich } from './rich'
import { StagesBand } from './stages-band'
import { WhyBand } from './why-band'

export function KickstarterPage({ dates }: { dates?: CmsProgramDate } = {}) {
  const { hero } = kickstarter
  const badgeText = dates ? programBadge(dates) : hero.badge
  const primaryLabel = dates?.primaryCtaLabel || hero.primary
  const applyUrl = dates?.applyUrl || kickstarter.applyUrl
  const contactCtas = kickstarter.contact.ctas.map((cta, index) =>
    index === 0
      ? applyUrl.startsWith('#')
        ? { label: cta.label }
        : { ...cta, href: applyUrl }
      : cta,
  )

  return (
    <DesignPage service={kickstarter.service}>
      <DesignHero
        headline={<Rich html={hero.headline} />}
        lead={hero.lead}
        badge={
          <>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {badgeText}
          </>
        }
        actions={
          <>
            <ApplyLink className={ctaClass('accent')} label={primaryLabel} dates={dates}>
              {primaryLabel}
              <ArrowIcon />
            </ApplyLink>
            <Cta variant="secondary" intent={hero.secondary}>
              {hero.secondary}
            </Cta>
          </>
        }
        photos={hero.photos}
        actionsMarginTop={20}
      />
      <Glance dates={dates} />
      <WhyBand />
      <FitBand dates={dates} />
      <StagesBand dates={dates} />
      <ChangeBand />
      <CaseStudyCards heading={<Rich html={kickstarter.caseStudies.heading} />} cards={kickstarter.caseStudies.cards} />
      <ContactBand
        heading={<Rich html={kickstarter.contact.heading} />}
        body={kickstarter.contact.body}
        ctas={contactCtas}
        headingMaxWidth="22ch"
      />
      <ExploreMore cards={kickstarter.explore} />
    </DesignPage>
  )
}
