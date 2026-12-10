import { afterEach, describe, it, expect, vi } from "vitest";
import {
  addMonths,
  dayAfter,
  dayOfMonth,
  decidePosting,
  dueCount,
  INTERVAL_MONTHS,
  isLate,
  nextFutureDate,
  parisToday,
  type Schedule,
} from "@/lib/recurring";
import { recurringExpenseInput } from "@/lib/validators";

function rule(over: Partial<Schedule> = {}): Schedule {
  return {
    nextOn: "2027-01-05",
    intervalMonths: 1,
    dayOfMonth: 5,
    active: true,
    ...over,
  };
}

describe("parisToday", () => {
  it("is already tomorrow in Paris late in the UTC evening", () => {
    expect(parisToday(new Date("2026-12-10T23:30:00Z"))).toBe("2026-12-11");
    expect(parisToday(new Date("2026-07-10T22:30:00Z"))).toBe("2026-07-11");
  });

  it("is still the same day an hour earlier", () => {
    expect(parisToday(new Date("2026-12-10T22:30:00Z"))).toBe("2026-12-10");
    expect(parisToday(new Date("2026-07-10T21:30:00Z"))).toBe("2026-07-10");
  });
});

describe("parisToday format", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is an ISO date that agrees with Paris time around every midnight", () => {
    // Paris is UTC+1 or UTC+2. Work out which with the EU rule (last Sundays
    // of March and October, 01:00 UTC) rather than by asking Intl again.
    const lastSunday = (year: number, month: number) => {
      const d = new Date(Date.UTC(year, month + 1, 0, 1));
      d.setUTCDate(d.getUTCDate() - d.getUTCDay());
      return d.getTime();
    };
    const start = Date.UTC(2027, 0, 1, 21, 30);
    for (let day = 0; day < 365; day++) {
      for (const hour of [0, 1, 2, 3]) {
        const now = start + (day * 24 + hour) * 3_600_000;
        const summer = now >= lastSunday(2027, 2) && now < lastSunday(2027, 9);
        const expected = new Date(now + (summer ? 2 : 1) * 3_600_000)
          .toISOString()
          .slice(0, 10);
        const actual = parisToday(new Date(now));
        expect(actual).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(actual).toBe(expected);
      }
    }
  });

  it("throws rather than return something that isn't an ISO date", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockReturnValue([
      { type: "year", value: "27" },
      { type: "month", value: "1" },
      { type: "day", value: "5" },
    ]);
    expect(() => parisToday()).toThrow("Unexpected date format");
  });
});

describe("addMonths", () => {
  it("crosses the year", () => {
    expect(addMonths("2026-12-05", 1, 5)).toBe("2027-01-05");
  });

  it("caps the 31st in short months, then returns to it", () => {
    const dates = ["2027-01-31"];
    for (let i = 0; i < 4; i++) dates.push(addMonths(dates[i], 1, 31));
    expect(dates).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
    ]);
  });

  it("handles 29 February yearly, returning to it in leap years", () => {
    expect(addMonths("2028-02-29", 12, 29)).toBe("2029-02-28");
    expect(addMonths("2031-02-28", 12, 29)).toBe("2032-02-29");
    expect(addMonths("2099-02-28", 12, 29)).toBe("2100-02-28");
  });

  it.each([
    [1, "2026-12-15"],
    [2, "2027-01-15"],
    [3, "2027-02-15"],
    [6, "2027-05-15"],
    [12, "2027-11-15"],
  ])("steps by %i months", (months, expected) => {
    expect(INTERVAL_MONTHS).toContain(months);
    expect(addMonths("2026-11-15", months, 15)).toBe(expected);
  });
});

describe("dayAfter / dayOfMonth", () => {
  it("steps over month and year ends", () => {
    expect(dayAfter("2026-12-10")).toBe("2026-12-11");
    expect(dayAfter("2027-02-28")).toBe("2027-03-01");
    expect(dayAfter("2028-02-28")).toBe("2028-02-29");
    expect(dayAfter("2026-12-31")).toBe("2027-01-01");
  });

  it("reads the day", () => {
    expect(dayOfMonth("2027-01-05")).toBe(5);
    expect(dayOfMonth("2027-01-31")).toBe(31);
  });
});

describe("decidePosting", () => {
  it("does nothing before the due date", () => {
    expect(decidePosting(rule(), "2027-01-04")).toEqual({ kind: "none" });
  });

  it("posts on the due date and advances", () => {
    expect(decidePosting(rule(), "2027-01-05")).toEqual({
      kind: "post",
      dueOn: "2027-01-05",
      nextOn: "2027-02-05",
    });
  });

  it("posts a single missed date, keeping its own date", () => {
    expect(decidePosting(rule(), "2027-02-04")).toEqual({
      kind: "post",
      dueOn: "2027-01-05",
      nextOn: "2027-02-05",
    });
  });

  it("posts nothing once a second date is due", () => {
    expect(decidePosting(rule(), "2027-02-05")).toEqual({
      kind: "too_many",
      count: 2,
    });
    expect(decidePosting(rule(), "2027-06-30")).toEqual({
      kind: "too_many",
      count: 6,
    });
  });

  it("does nothing while paused, however late", () => {
    expect(decidePosting(rule({ active: false }), "2027-06-30")).toEqual({
      kind: "none",
    });
  });

  it("keeps the intended day when advancing from a capped date", () => {
    expect(
      decidePosting(rule({ nextOn: "2027-02-28", dayOfMonth: 31 }), "2027-02-28"),
    ).toMatchObject({ kind: "post", nextOn: "2027-03-31" });
  });
});

describe("isLate / dueCount", () => {
  it("is due but not late on the day itself", () => {
    expect(isLate(rule(), "2027-01-05")).toBe(false);
    expect(dueCount(rule(), "2027-01-05")).toBe(1);
    expect(isLate(rule(), "2027-01-06")).toBe(true);
  });

  it("is never late while paused", () => {
    expect(isLate(rule({ active: false }), "2027-06-30")).toBe(false);
    expect(dueCount(rule({ active: false }), "2027-06-30")).toBe(0);
  });
});

describe("nextFutureDate", () => {
  it("leaves a future date alone", () => {
    expect(nextFutureDate(rule(), "2026-12-10")).toBe("2027-01-05");
  });

  it("skips missed dates and today itself, keeping the rhythm", () => {
    expect(nextFutureDate(rule(), "2027-03-05")).toBe("2027-04-05");
    expect(nextFutureDate(rule({ intervalMonths: 3 }), "2027-03-05")).toBe(
      "2027-04-05",
    );
  });

  it("works for a paused rule", () => {
    expect(nextFutureDate(rule({ active: false }), "2027-03-10")).toBe(
      "2027-04-05",
    );
  });
});

describe("recurringExpenseInput", () => {
  const valid = {
    memberId: "m1",
    amountCents: 4500,
    description: "Électricité",
    categoryId: "utilities",
    intervalMonths: 1,
    nextOn: "2027-01-05",
  };

  it("accepts a normal rule", () => {
    expect(recurringExpenseInput.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["zero amount", { amountCents: 0 }],
    ["negative amount", { amountCents: -100 }],
    ["fractional cents", { amountCents: 45.5 }],
    ["unknown frequency", { intervalMonths: 4 }],
    ["impossible date", { nextOn: "2027-02-31" }],
    ["missing date", { nextOn: "" }],
    ["missing payer", { memberId: "" }],
  ])("rejects %s", (_name, over) => {
    const result = recurringExpenseInput.safeParse({ ...valid, ...over });
    expect(result.success).toBe(false);
  });

  it("answers in French", () => {
    const messages = [{ intervalMonths: 4 }, { nextOn: "2027-02-31" }].map(
      (over) =>
        recurringExpenseInput.safeParse({ ...valid, ...over }).error?.issues[0]
          .message,
    );
    expect(messages).toEqual(["Fréquence invalide", "Date invalide"]);
  });
});
