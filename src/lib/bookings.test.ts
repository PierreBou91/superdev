import { describe, it, expect } from "vitest";
import { nights, rangesOverlap, findConflicts } from "@/lib/bookings";

describe("nights", () => {
  it("counts nights between arrival and departure", () => {
    expect(nights("2026-02-13", "2026-02-16")).toBe(3);
    expect(nights("2026-02-13", "2026-02-14")).toBe(1);
  });
  it("is timezone-safe across month/year boundaries", () => {
    expect(nights("2026-12-30", "2027-01-02")).toBe(3);
  });
});

describe("rangesOverlap", () => {
  it("allows back-to-back turnover (departure day reused)", () => {
    // A: 13→16, B: 16→18 — B arrives the morning A leaves.
    expect(rangesOverlap("2026-02-13", "2026-02-16", "2026-02-16", "2026-02-18")).toBe(false);
  });
  it("detects a real overlapping night", () => {
    expect(rangesOverlap("2026-02-13", "2026-02-16", "2026-02-15", "2026-02-18")).toBe(true);
  });
  it("detects full containment", () => {
    expect(rangesOverlap("2026-02-10", "2026-02-20", "2026-02-13", "2026-02-15")).toBe(true);
  });
});

describe("findConflicts", () => {
  const existing = [
    { id: "a", startDate: "2026-02-13", endDate: "2026-02-16" },
    { id: "b", startDate: "2026-02-20", endDate: "2026-02-27" },
  ];

  it("returns clashing bookings", () => {
    const c = findConflicts({ startDate: "2026-02-15", endDate: "2026-02-21" }, existing);
    expect(c.map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("returns none for a free gap", () => {
    expect(findConflicts({ startDate: "2026-02-16", endDate: "2026-02-20" }, existing)).toEqual([]);
  });
  it("excludes the booking being edited", () => {
    const c = findConflicts({ startDate: "2026-02-13", endDate: "2026-02-16" }, existing, "a");
    expect(c).toEqual([]);
  });
});
