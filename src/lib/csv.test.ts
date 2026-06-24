import { describe, it, expect } from "vitest";
import { toCsv, centsToCsvAmount, isoToFrDate } from "@/lib/csv";

describe("toCsv", () => {
  it("prepends a UTF-8 BOM and uses ; + CRLF", () => {
    const out = toCsv([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(out.charCodeAt(0)).toBe(0xfeff); // BOM
    expect(out).toBe("﻿a;b\r\n1;2");
  });

  it("quotes fields containing the separator, quotes, or newlines", () => {
    const out = toCsv([["a;b", 'say "hi"', "line\nbreak", "plain"]]);
    expect(out).toBe('﻿"a;b";"say ""hi""";"line\nbreak";plain');
  });

  it("renders null/undefined as empty fields", () => {
    expect(toCsv([[null, undefined, "x"]])).toBe("﻿;;x");
  });
});

describe("centsToCsvAmount", () => {
  it("formats integer cents with a comma decimal", () => {
    expect(centsToCsvAmount(120050)).toBe("1200,50");
    expect(centsToCsvAmount(9)).toBe("0,09");
    expect(centsToCsvAmount(0)).toBe("0,00");
  });
});

describe("isoToFrDate", () => {
  it("reformats yyyy-mm-dd to dd/mm/yyyy", () => {
    expect(isoToFrDate("2026-02-18")).toBe("18/02/2026");
  });
});
