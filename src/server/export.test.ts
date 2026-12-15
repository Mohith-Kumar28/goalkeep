import { describe, expect, it } from "vitest"
import { parseMonthRange } from "./export"

describe("parseMonthRange", () => {
  it("returns half-open UTC ISO bounds for valid months", () => {
    expect(parseMonthRange("2026-01")).toEqual({
      month: "2026-01",
      start: "2026-01-01T00:00:00.000Z",
      end: "2026-02-01T00:00:00.000Z",
    })
    expect(parseMonthRange("2026-09")).toEqual({
      month: "2026-09",
      start: "2026-09-01T00:00:00.000Z",
      end: "2026-10-01T00:00:00.000Z",
    })
    expect(parseMonthRange(" 2026-06 ")).toEqual({
      month: "2026-06",
      start: "2026-06-01T00:00:00.000Z",
      end: "2026-07-01T00:00:00.000Z",
    })
  })

  it("rolls December over to January of the next year", () => {
    expect(parseMonthRange("2026-12")).toEqual({
      month: "2026-12",
      start: "2026-12-01T00:00:00.000Z",
      end: "2027-01-01T00:00:00.000Z",
    })
  })

  it("rejects invalid, malformed, and missing month values", () => {
    for (const bad of [
      undefined,
      null,
      "",
      "   ",
      "2026-00",
      "2026-13",
      "2026-1",
      "26-01",
      "2026-01-01",
      "not-a-month",
      "2026/05",
    ]) {
      expect(parseMonthRange(bad)).toBeNull()
    }
  })
})
