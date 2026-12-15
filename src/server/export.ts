import type { env as WorkerEnv } from "cloudflare:workers"
import { collections, csvFields } from "./admin/collections"
import type { Collection, CollectionId } from "./admin/collections"

/**
 * CSV downloads of the form tables, for Goalkeep to open in a spreadsheet.
 * Columns come from the admin collection registry. Each token URL needs
 * `?token=` equal to the EXPORT_TOKEN secret; without it, or with the wrong
 * one, the route answers 404 as if it did not exist. The signed-in admin
 * downloads the same files from /api/admin/export/<collection>.
 */

export type ExportId = CollectionId

export type MonthRange = {
  month: string
  start: string
  end: string
}

const MONTH_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/

export function parseMonthRange(month?: string | null): MonthRange | null {
  if (typeof month !== "string") return null
  const trimmed = month.trim()
  const match = MONTH_KEY.exec(trimmed)
  if (!match) return null
  const year = Number(match[1])
  const monthNum = Number(match[2])
  const nextYear = monthNum === 12 ? year + 1 : year
  const nextMonth = monthNum === 12 ? 1 : monthNum + 1
  return {
    month: trimmed,
    start: `${String(year).padStart(4, "0")}-${String(monthNum).padStart(2, "0")}-01T00:00:00.000Z`,
    end: `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-01T00:00:00.000Z`,
  }
}

/* A spreadsheet runs a cell that starts with one of these as a formula, and
   every value here was typed into a public form. */
const FORMULA = /^[=+\-@\t\r]/

function cell(value: unknown) {
  if (value === null || value === undefined) return ""
  if (typeof value === "number") return String(value)
  let text = String(value)
  if (FORMULA.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const workersModuleSpecifier = () => "cloudflare:workers"

const workerEnv = async () =>
  (
    (await import(/* @vite-ignore */ workersModuleSpecifier())) as { env: typeof WorkerEnv }
  ).env

export async function collectionCsv(collection: Collection, month?: string | null) {
  const env = await workerEnv()
  const columns = csvFields(collection).map((field) => field.key)
  const range = parseMonthRange(month)
  const statement = range
    ? env.DB.prepare(
        `SELECT ${columns.join(", ")} FROM ${collection.table} WHERE created_at >= ? AND created_at < ? ORDER BY id`
      ).bind(range.start, range.end)
    : env.DB.prepare(
        `SELECT ${columns.join(", ")} FROM ${collection.table} ORDER BY id`
      )
  const { results } = await statement.all()
  const lines = [
    columns.join(","),
    ...results.map((row) => columns.map((column) => cell(row[column])).join(",")),
  ]
  const filename = range
    ? collection.file.replace(/\.csv$/, `-${range.month}.csv`)
    : collection.file

  // The byte-order mark makes Excel read the file as UTF-8.
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  })
}

export async function exportCsv(request: Request, id: ExportId) {
  const env = await workerEnv()
  const url = new URL(request.url)
  const token = url.searchParams.get("token")
  if (!env.EXPORT_TOKEN || token !== env.EXPORT_TOKEN) {
    return new Response("Not found", { status: 404 })
  }
  return collectionCsv(collections[id], url.searchParams.get("month"))
}
