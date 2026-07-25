import { describe, expect, it } from "vitest";
import {
  canMutateOwned,
  canMutateSettlement,
  isAdmin,
  type ActingUser,
} from "@/lib/authz";

const owner: ActingUser = { id: "u1", role: "member" };
const other: ActingUser = { id: "u2", role: "member" };
const adminUser: ActingUser = { id: "u3", role: "admin" };

describe("isAdmin", () => {
  it("accepts only the admin role", () => {
    expect(isAdmin("admin")).toBe(true);
    expect(isAdmin("member")).toBe(false);
  });

  it("treats a missing role as not admin", () => {
    // `user.role` is nullable in the schema (defaults to "member").
    expect(isAdmin(null)).toBe(false);
    expect(isAdmin(undefined)).toBe(false);
  });
});

describe("canMutateOwned", () => {
  it("lets the owner mutate their own row", () => {
    expect(canMutateOwned("u1", owner)).toBe(true);
  });

  it("refuses a different member", () => {
    expect(canMutateOwned("u1", other)).toBe(false);
  });

  it("lets an admin mutate someone else's row", () => {
    expect(canMutateOwned("u1", adminUser)).toBe(true);
  });
});

describe("canMutateSettlement", () => {
  const settlement = { fromUserId: "u1", toUserId: "u2" };

  it("lets the payer edit it", () => {
    expect(canMutateSettlement(settlement, owner)).toBe(true);
  });

  it("lets the payee edit it — either party may correct the record", () => {
    expect(canMutateSettlement(settlement, other)).toBe(true);
  });

  it("refuses an uninvolved third party", () => {
    expect(
      canMutateSettlement(settlement, { id: "u9", role: "member" }),
    ).toBe(false);
  });

  it("lets an admin edit a settlement they are not part of", () => {
    expect(canMutateSettlement(settlement, adminUser)).toBe(true);
  });
});
