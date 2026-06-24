import { describe, it, expect } from "vitest";
import {
  computeBalances,
  simplifyDebts,
  computeProfitability,
  type BalanceMember,
  type BalanceTxn,
  type BalanceSettlement,
} from "@/lib/balances";

const members: BalanceMember[] = [
  { id: "a", name: "A" },
  { id: "b", name: "B" },
  { id: "c", name: "C" },
  { id: "d", name: "D" },
];

function balanceOf(
  result: ReturnType<typeof computeBalances>,
  id: string,
): number {
  return result.find((r) => r.memberId === id)!.balanceCents;
}

function sum(result: ReturnType<typeof computeBalances>): number {
  return result.reduce((acc, r) => acc + r.balanceCents, 0);
}

describe("computeBalances", () => {
  it("splits a single expense equally; payer is ahead by the rest", () => {
    const txns: BalanceTxn[] = [
      { kind: "expense", memberId: "a", amountCents: 10000 },
    ];
    const res = computeBalances(members, txns);
    expect(balanceOf(res, "a")).toBe(7500); // 100 − 25
    expect(balanceOf(res, "b")).toBe(-2500);
    expect(balanceOf(res, "c")).toBe(-2500);
    expect(balanceOf(res, "d")).toBe(-2500);
    expect(sum(res)).toBe(0);
  });

  it("treats income as a negative expense credited to the receiver", () => {
    // A pays 100 expense; B receives 40 income. Net pot = 60 → 15 each.
    const txns: BalanceTxn[] = [
      { kind: "expense", memberId: "a", amountCents: 10000 },
      { kind: "income", memberId: "b", amountCents: 4000 },
    ];
    const res = computeBalances(members, txns);
    // contributions: A=+10000, B=-4000, C=0, D=0 ; share = 1500
    expect(balanceOf(res, "a")).toBe(8500);
    expect(balanceOf(res, "b")).toBe(-5500);
    expect(balanceOf(res, "c")).toBe(-1500);
    expect(balanceOf(res, "d")).toBe(-1500);
    expect(sum(res)).toBe(0);
  });

  it("applies settlements: debtor paying creditor moves both toward zero", () => {
    const txns: BalanceTxn[] = [
      { kind: "expense", memberId: "a", amountCents: 10000 },
    ];
    // B owes 2500, pays A 2500 → B back to 0, A down to 5000.
    const settlements: BalanceSettlement[] = [
      { fromUserId: "b", toUserId: "a", amountCents: 2500 },
    ];
    const res = computeBalances(members, txns, settlements);
    expect(balanceOf(res, "a")).toBe(5000);
    expect(balanceOf(res, "b")).toBe(0);
    expect(sum(res)).toBe(0);
  });

  it("keeps balances summing to zero when the split is not even", () => {
    // 10001 cents across 4 → shares 2501,2500,2500,2500.
    const txns: BalanceTxn[] = [
      { kind: "expense", memberId: "a", amountCents: 10001 },
    ];
    const res = computeBalances(members, txns);
    expect(sum(res)).toBe(0);
    // payer A: contribution 10001 − share 2501 = 7500
    expect(balanceOf(res, "a")).toBe(7500);
  });

  it("ignores transactions from unknown members", () => {
    const txns: BalanceTxn[] = [
      { kind: "expense", memberId: "ghost", amountCents: 9999 },
    ];
    const res = computeBalances(members, txns);
    expect(sum(res)).toBe(0);
    res.forEach((r) => expect(r.balanceCents).toBe(0));
  });
});

describe("simplifyDebts", () => {
  it("produces transfers that conserve every balance", () => {
    const txns: BalanceTxn[] = [
      { kind: "expense", memberId: "a", amountCents: 10000 },
      { kind: "expense", memberId: "b", amountCents: 2000 },
    ];
    const balances = computeBalances(members, txns);
    const transfers = simplifyDebts(balances);

    // Reconstruct net effect of transfers and check it cancels balances.
    const net = new Map(balances.map((b) => [b.memberId, b.balanceCents]));
    for (const t of transfers) {
      net.set(t.fromId, net.get(t.fromId)! + t.amountCents);
      net.set(t.toId, net.get(t.toId)! - t.amountCents);
    }
    for (const v of net.values()) expect(v).toBe(0);
    // Never more transfers than members − 1.
    expect(transfers.length).toBeLessThanOrEqual(members.length - 1);
    // All positive amounts, debtor→creditor.
    transfers.forEach((t) => expect(t.amountCents).toBeGreaterThan(0));
  });

  it("returns no transfers when everyone is settled", () => {
    const balances = computeBalances(members, []);
    expect(simplifyDebts(balances)).toEqual([]);
  });
});

describe("computeProfitability", () => {
  it("computes income − expenses", () => {
    const txns: BalanceTxn[] = [
      { kind: "income", memberId: "a", amountCents: 200000 },
      { kind: "expense", memberId: "b", amountCents: 50000 },
      { kind: "expense", memberId: "c", amountCents: 30000 },
    ];
    const p = computeProfitability(txns);
    expect(p.totalIncomeCents).toBe(200000);
    expect(p.totalExpensesCents).toBe(80000);
    expect(p.netCents).toBe(120000);
  });
});
