export const site = {
  name: 'Goalkeep',
  /**
   * The footer line. Replaced in the September 2026 copy replacement, which
   * folded both of the footer's old lines — "Data with the team, not at them."
   * and "Goalkeep — data consultancy for the social sector. Mumbai, India." —
   * into this one sentence.
   */
  tagline:
    'Goalkeep enables organisations to measure, communicate and deepen their impact with confidence.',
  /**
   * <title> / og:title and the meta description - what shows when the link is
   * shared. 23 Oct: Rumit sent both, built from the hero headline and typing
   * line, because the old ones read wrong in a shared link.
   */
  metaTitle: 'Goalkeep enables social sector organisations to use data to scale impact.',
  description:
    'We work with nonprofits, funders, and ecosystem partners to turn data into decisions.',
  url: 'https://goalkeep.org',
}

/** Page colours of the services and programs pages. The values live in design.css, keyed by `data-theme`. */
export type PageTheme = 'navy' | 'blue' | 'teal' | 'coral' | 'gold' | 'sun'

export type NavChild = {
  label: string
  description: string
  to: string
  /** The header colour while this page is open. */
  theme: PageTheme
  /** The tint behind this entry in the menu while its page is open. */
  tint: string
}

export type NavItem = {
  label: string
  to: string
  children?: Array<NavChild>
}

/** No blog posts are public yet, so nav and footer hide the blog until VITE_BLOG_LIVE=true; the routes still load by URL. */
export const blogLive = import.meta.env.VITE_BLOG_LIVE === 'true'

const blogHref = '/resources/blog'

const resourceChildren: Array<NavChild> = [
  {
    label: 'Data Culture Quiz',
    description: "Assess your organization's data health",
    to: '/resources/data-quiz',
    theme: 'navy',
    tint: '#FBF3DF',
  },
  {
    label: 'The Keep-Up',
    description: 'Subscribe to our monthly newsletter',
    to: '/resources/newsletter',
    theme: 'navy',
    tint: '#EAEFF9',
  },
  {
    label: 'Blog',
    description: 'Read the latest articles on all things data',
    to: '/resources/blog',
    theme: 'navy',
    tint: '#E7F2F0',
  },
]

const baseNavStart: Array<NavItem> = [
  { label: 'About us', to: '/about' },
  {
    label: 'What we do',
    to: '/#what-we-do',
    children: [
      {
        label: 'Impact and measurement strategy',
        description: 'Turn your Theory of Change into a usable framework',
        to: '/services/impact-and-measurement-strategy',
        theme: 'gold',
        tint: '#FBF3DF',
      },
      {
        label: 'Data systems and workflows',
        description: 'An integrated system that scales with you',
        to: '/services/data-systems-and-workflows',
        theme: 'blue',
        tint: '#EAEFF9',
      },
      {
        label: 'Dashboards and reporting',
        description: 'Use your data to make better decisions',
        to: '/services/dashboards-and-reporting',
        theme: 'coral',
        tint: '#FBEEE9',
      },
      {
        label: 'Data adoption and capacity-building',
        description: 'Build a data-confident workforce',
        to: '/services/data-adoption-and-capacity-building',
        theme: 'teal',
        tint: '#E7F2F0',
      },
    ],
  },
  {
    label: 'Programs',
    to: '/programs',
    children: [
      {
        label: 'Kickstarter Program',
        description: 'A data backbone for early-stage nonprofits',
        to: '/programs/kickstarter',
        theme: 'navy',
        tint: '#FBF3DF',
      },
      {
        label: 'Data Literacy Program',
        description: 'Scale data best practices within your teams',
        to: '/programs/data-literacy',
        theme: 'navy',
        tint: '#E7F2F0',
      },
    ],
  },
  { label: 'Case studies', to: '/case-studies' },
]

export function navFor(isBlogLive: boolean): Array<NavItem> {
  return [
    ...baseNavStart,
    {
      label: 'Resources',
      to: isBlogLive ? blogHref : '/resources/data-quiz',
      children: resourceChildren.filter((child) => isBlogLive || child.to !== blogHref),
    },
    { label: 'Contact', to: '/#contact' },
  ]
}

export const nav: Array<NavItem> = navFor(blogLive)

/** The menu entry for a page, if it has one. */
export function navChildFor(pathname: string, isBlogLive: boolean = blogLive): NavChild | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  return navFor(isBlogLive).flatMap((item) => item.children ?? []).find((child) => child.to === path)
}

export function themeForPath(pathname: string): PageTheme {
  return navChildFor(pathname)?.theme ?? 'navy'
}

export const contactHref = '/#contact'

export const contactEmail = 'aditya@goalkeep.org'
export const linkedinUrl = 'https://www.linkedin.com/company/goalkeep'

/**
 * The thin strip above the header. Set `enabled` to true to show it; `text`
 * is the one line, and `link` is the underlined call to action after it.
 */
export const banner = {
  enabled: false,
  text: 'Kickstarter applications are open.',
  link: { label: 'Apply now', to: '/programs/kickstarter' },
}

const footerFrom = (items: Array<NavItem>, label: string) =>
  (items.find((item) => item.label === label)?.children ?? []).map((child) => ({ label: child.label, to: child.to }))

export function footerGroupsFor(isBlogLive: boolean) {
  const items = navFor(isBlogLive)
  return [
    { heading: 'Services', links: footerFrom(items, 'What we do') },
    {
      heading: 'Programs',
      links: [
        { label: 'Kickstarter program', to: '/programs/kickstarter' },
        { label: 'Data Literacy program', to: '/programs/data-literacy' },
      ],
    },
    {
      heading: 'Resources',
      links: [
        ...(isBlogLive ? [{ label: 'Field notes', to: blogHref }] : []),
        { label: 'Newsletter', to: '/resources/newsletter' },
        { label: 'Data culture quiz', to: '/resources/data-quiz' },
      ],
    },
    {
      heading: 'Goalkeep',
      links: [
        { label: 'About', to: '/about' },
        { label: 'Meet our team', to: '/about#team' },
        { label: 'Contact us', to: contactHref },
      ],
    },
  ]
}

export const footerGroups = footerGroupsFor(blogLive)
