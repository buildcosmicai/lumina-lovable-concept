import { describe, expect, it } from "bun:test";
import { applyScoped, expand, nextDates, recurrenceSummary, seriesConflicts, mockBookings, conflictKeys } from "./calendar-data.ts";

const weekly = { freq: "weekly", interval: 1, weekdays: [1, 3], monthlyMode: "day", end: { type: "until", until: "2027-01-30" } };
const base = { id: "s", title: "Sync", roomId: "r-forum", calendarId: "c-gws", date: "2026-11-30", startMin: 600, endMin: 660, organizerId: "u-priya", attendees: [], source: "lumina", status: "confirmed", privacy: "title", online: false, description: "", recurrence: weekly };

describe("calendar recurrence", () => {
  it("summarises weekly rules in plain language", () => {
    expect(recurrenceSummary(weekly, "2026-11-30")).toBe("Every week on Mon and Wed until 30 Jan");
  });
  it("lists the next five dates", () => {
    expect(nextDates(weekly, "2026-11-30")).toEqual(["2026-11-30", "2026-12-02", "2026-12-07", "2026-12-09", "2026-12-14"]);
  });
  it("supports second Tuesday monthly rules and occurrence counts", () => {
    const rule = { freq: "monthly", interval: 1, weekdays: [], monthlyMode: "nth", end: { type: "count", count: 3 } };
    expect(nextDates(rule, "2026-12-08", 5)).toEqual(["2026-12-08", "2027-01-12", "2027-02-09"]);
  });
  it("edits only one occurrence", () => {
    const next = applyScoped([base], { ...base, date: "2026-12-02", occurrenceDate: "2026-12-02", key: "", seriesStart: base.date }, "one", { startMin: 720, endMin: 780 });
    const occ = expand(next, "2026-12-02", "2026-12-07");
    expect(occ.map((o) => o.startMin)).toEqual([720, 600]);
  });
  it("splits a series for this and following", () => {
    const next = applyScoped([base], { ...base, occurrenceDate: "2026-12-07", key: "", seriesStart: base.date }, "following", { startMin: 900, endMin: 960 }, () => "s2");
    expect(next.find((b) => b.id === "s").recurrence.end).toEqual({ type: "until", until: "2026-12-06" });
    expect(expand(next, "2026-11-30", "2026-12-09").map((o) => o.startMin)).toEqual([600, 600, 900, 900]);
  });
  it("deletes a single occurrence", () => {
    const next = applyScoped([base], { ...base, occurrenceDate: "2026-12-02", key: "", seriesStart: base.date }, "one", null);
    expect(expand(next, "2026-11-30", "2026-12-07").map((o) => o.date)).toEqual(["2026-11-30", "2026-12-07"]);
  });
  it("lists the dates a new series clashes on", () => {
    const other = { ...base, id: "o", recurrence: undefined, date: "2026-12-09", startMin: 630, endMin: 690 };
    expect(seriesConflicts([other], { ...base, id: "new" })).toEqual(["2026-12-09"]);
  });
  it("flags the seeded double-booking in Forum", () => {
    const occ = expand(mockBookings("2026-11-23"), "2026-11-23", "2026-11-29");
    expect([...conflictKeys(occ)].sort()).toEqual(["b-clash@2026-11-23", "b-panel@2026-11-23"]);
  });
});
