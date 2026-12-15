/**
 * The slice of the Workers runtime the site uses. @cloudflare/workers-types
 * isn't installed and its globals clash with the DOM lib, so this declares
 * only the D1 binding from wrangler.jsonc and the email, Mailchimp, export and admin variables.
 */
declare module "cloudflare:workers" {
  export interface D1Result {
    success: boolean
    meta: { changes: number; last_row_id?: number }
  }

  export interface D1PreparedStatement {
    bind: (...values: Array<string | number | null>) => D1PreparedStatement
    run: () => Promise<D1Result>
    all: () => Promise<{ results: Array<Record<string, unknown>> }>
    first: () => Promise<Record<string, unknown> | null>
  }

  export interface D1Database {
    prepare: (query: string) => D1PreparedStatement
    batch: (statements: Array<D1PreparedStatement>) => Promise<Array<D1Result>>
  }

  export const env: {
    DB: D1Database
    /** Secret: `wrangler secret put RESEND_API_KEY`. */
    RESEND_API_KEY?: string
    /** Sender on a Resend-verified domain, e.g. "Goalkeep <website@goalkeep.net>". */
    CONTACT_EMAIL_FROM?: string
    QUIZ_EMAIL_FROM?: string
    QUIZ_REPLY_TO?: string
    /** Comma-separated addresses that receive each contact enquiry. */
    CONTACT_EMAIL_TO?: string
    /** Secret: a Mailchimp Marketing API key, ending in its server, e.g. "…-us8". */
    MAILCHIMP_API_KEY?: string
    /** Secret: the audience (list) id the forms add members to. */
    MAILCHIMP_LIST_ID?: string
    /** Secret: unlocks /api/export/newsletter.csv and /api/export/quiz.csv as `?token=`. */
    EXPORT_TOKEN?: string
    /** Secret: the admin dashboard's password. Unset, /admin answers 404. */
    ADMIN_PASSWORD?: string
    /** Optional fallback Google Analytics 4 measurement ID (e.g. "G-XXXXXXXXXX"). */
    GA_MEASUREMENT_ID?: string
    /** Optional fallback LinkedIn Insight Tag partner ID (digits only). */
    LINKEDIN_PARTNER_ID?: string
  }
}
