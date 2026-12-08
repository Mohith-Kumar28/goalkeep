import type { LogoGroup } from "@/components/primitives/logo-ticker"
import { about } from "@/content/design/about"
import type { Person } from "@/content/design/about"
import "@/styles/design-about.css"
import { FounderBand } from "./founder-band"
import { MissionBand } from "./mission-band"
import { PartnersBand } from "./partners-band"
import { TeamBand } from "./team-band"
import { WaysBand } from "./ways-band"

export function AboutPage({
  people,
  partnerGroups,
}: {
  people?: Array<Person>
  partnerGroups?: Array<LogoGroup>
} = {}) {
  return (
    <div className="dc">
      <FounderBand founder={about.founder} />
      <MissionBand mission={about.mission} />
      <TeamBand team={{ ...about.team, people: people ?? about.team.people }} />
      <PartnersBand partners={about.partners} groups={partnerGroups} />
      <WaysBand ways={about.ways} />
    </div>
  )
}
