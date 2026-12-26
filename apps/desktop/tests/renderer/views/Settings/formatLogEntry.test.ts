import {describe, expect, it} from "vitest"

import {toLocaleDateTime} from "@daily/std"

import {
  formatLogEntry,
  formatLogText,
} from "@/ui/views/Settings/{fragments}/SyncSettings/{fragments}/ServerDetails/{fragments}/ServerLogs/utils/formatLogEntry"

import type {RequestLogEntry} from "@daily/protocol"

function makeEntry(overrides: Partial<RequestLogEntry> = {}): RequestLogEntry {
  return {
    at: "2026-11-11T10:00:00.000Z",
    firstAt: "2026-11-11T10:00:00.000Z",
    level: "info",
    source: "mac",
    method: "GET",
    path: "/v1/agents",
    status: 200,
    durationMs: 12,
    device: null,
    error: null,
    ...overrides,
  }
}

describe("formatLogEntry", () => {
  it("formats a single timestamp, uppercased level, HTTP status, and empty tail when firstAt matches at", () => {
    const entry = makeEntry()

    expect(formatLogEntry(entry)).toEqual({
      time: toLocaleDateTime(entry.at),
      level: "INFO",
      source: "mac",
      request: "GET /v1/agents",
      status: "200",
      duration: "12 ms",
      tail: "",
    })
  })

  it("formats a timestamp range, em-dash for a missing status, and combines device and error in tail", () => {
    const entry = makeEntry({
      firstAt: "2026-11-11T10:03:00.000Z",
      at: "2026-11-11T10:05:00.000Z",
      level: "error",
      method: "POST",
      path: "/v1/agents/revoke",
      status: null,
      durationMs: 8003,
      device: "MacBook",
      error: "UNREACHABLE: The request timed out",
    })

    expect(formatLogEntry(entry)).toEqual({
      time: `${toLocaleDateTime(entry.firstAt)} – ${toLocaleDateTime(entry.at)}`,
      level: "ERROR",
      source: "mac",
      request: "POST /v1/agents/revoke",
      status: "—",
      duration: "8003 ms",
      tail: "MacBook UNREACHABLE: The request timed out",
    })
  })
})

describe("formatLogText", () => {
  it("joins formatted lines with newlines and omits empty trailing segments", () => {
    const newer = makeEntry({
      firstAt: "2026-11-11T10:03:00.000Z",
      at: "2026-11-11T10:05:00.000Z",
      level: "error",
      method: "POST",
      path: "/v1/agents/revoke",
      status: null,
      durationMs: 8003,
      error: "UNREACHABLE: The request timed out",
    })
    const older = makeEntry()

    expect(formatLogText([newer, older])).toBe(
      [
        `${toLocaleDateTime(newer.firstAt)} – ${toLocaleDateTime(newer.at)} ERROR mac POST /v1/agents/revoke — 8003 ms UNREACHABLE: The request timed out`,
        `${toLocaleDateTime(older.at)} INFO mac GET /v1/agents 200 12 ms`,
      ].join("\n"),
    )
    expect(formatLogText([])).toBe("")
  })
})
