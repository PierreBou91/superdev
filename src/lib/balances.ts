/**
 * Tricount-style balance engine. Pure functions, no I/O — unit tested.
 *
 * Model (all amounts integer EUR cents):
 *  - Every expense splits equally across the members who share the costs.
 *  - Income is a "negative expense" credited to the member who received it.
 *  - A member's contribution = expenses they paid − income they received.
 *  - netGroupCost = total expenses − total income; fair share = netGroupCost
 *    divided among the cost-sharing members only.
 *  - balance = contribution − fairShare, then adjusted by recorded settlements.
 *  - Positive balance = the member is owed money (ahead). Negative = owes.
 *  Balances always sum to exactly zero.
 *
 * Two distinct questions, deliberately kept apart:
 *  - *whose money is counted* — everyone's, always;
 *  - *who carries a share of the cost* — only members with `sharesCosts`.
 * A "complice du 556" holds no share: they can advance money for the flat (and
 * are reimbursed in full) or collect money on its behalf (which they owe back),
 * but the net cost of the flat is never charged to them.
 *
 * ⚠ Shares are computed at read time from the members who share costs *today*,
 * with no record of who held a share when a given expense was made. Adding or
 * removing a propriétaire therefore re-splits the whole history retroactively
 * and silently changes every past balance. Safe only while the split never
 * changes. See "Adding a new propriétaire rewrites every past balance" in
 * AGENTS.md before touching the set of cost-sharing members.
 */

export type BalanceMember = {
  id: string;
  name: string;
  /** Absent means true, matching the `user.shares_costs` DB default. */
  sharesCosts?: boolean;
};
export type BalanceTxn = {
  kind: "expense" | "income";
  memberId: string;
  amountCents: number;
};
export type BalanceSettlement = {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
};

export type MemberBalance = {
  memberId: string;
  name: string;
  balanceCents: number;
};

export type Transfer = {
  fromId: string;
  toId: string;
  amountCents: number;
};

/**
 * Split `total` cents across `n` members as evenly as possible. The remainder
 * (total mod n) cents are handed out one each to the first members, so the
 * shares sum back to exactly `total`. Members are assumed pre-sorted by id for
 * determinism.
 */
function splitEvenly(total: number, n: number): number[] {
  if (n === 0) return [];
  const base = Math.trunc(total / n);
  let remainder = total - base * n; // can be negative if total < 0
  const step = remainder >= 0 ? 1 : -1;
  remainder = Math.abs(remainder);
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? step : 0));
}

export function computeBalances(
  members: BalanceMember[],
  transactions: BalanceTxn[],
  settlements: BalanceSettlement[] = [],
): MemberBalance[] {
  const sorted = [...members].sort((a, b) => a.id.localeCompare(b.id));
  const ids = sorted.map((m) => m.id);
  const contribution = new Map<string, number>(ids.map((id) => [id, 0]));

  let totalExpenses = 0;
  let totalIncome = 0;
  for (const tx of transactions) {
    if (!contribution.has(tx.memberId)) continue; // ignore unknown members
    if (tx.kind === "expense") {
      totalExpenses += tx.amountCents;
      contribution.set(tx.memberId, contribution.get(tx.memberId)! + tx.amountCents);
    } else {
      totalIncome += tx.amountCents;
      contribution.set(tx.memberId, contribution.get(tx.memberId)! - tx.amountCents);
    }
  }

  const netGroupCost = totalExpenses - totalIncome;

  // Only cost-sharing members are in the denominator. Note this is the *only*
  // place the flag is consulted: every member above still has their payments
  // and receipts counted, so a complice's spending can never go missing.
  const shareholders = sorted.filter((m) => m.sharesCosts !== false);
  // Degenerate case: with nobody sharing, a non-zero pot would have no one to
  // absorb it and the balances would stop summing to zero — an invariant
  // `simplifyDebts` depends on. Fall back to splitting across everyone.
  const denominator = shareholders.length > 0 ? shareholders : sorted;
  const shareAmounts = splitEvenly(netGroupCost, denominator.length);
  const shareOf = new Map<string, number>(
    denominator.map((m, i) => [m.id, shareAmounts[i]]),
  );

  const balance = new Map<string, number>();
  for (const id of ids) {
    balance.set(id, contribution.get(id)! - (shareOf.get(id) ?? 0));
  }

  // Apply settlements: A pays B → A owes less (balance up), B is owed less (down).
  for (const s of settlements) {
    if (balance.has(s.fromUserId)) {
      balance.set(s.fromUserId, balance.get(s.fromUserId)! + s.amountCents);
    }
    if (balance.has(s.toUserId)) {
      balance.set(s.toUserId, balance.get(s.toUserId)! - s.amountCents);
    }
  }

  return sorted.map((m) => ({
    memberId: m.id,
    name: m.name,
    balanceCents: balance.get(m.id)!,
  }));
}

/**
 * Greedy minimum-cash-flow: produce a small set of transfers that settles all
 * balances. Repeatedly matches the largest creditor with the largest debtor.
 */
export function simplifyDebts(balances: MemberBalance[]): Transfer[] {
  const creditors = balances
    .filter((b) => b.balanceCents > 0)
    .map((b) => ({ id: b.memberId, amount: b.balanceCents }));
  const debtors = balances
    .filter((b) => b.balanceCents < 0)
    .map((b) => ({ id: b.memberId, amount: -b.balanceCents }));

  // Largest first; tie-break on id for determinism.
  const byAmountDesc = (a: { id: string; amount: number }, b: { id: string; amount: number }) =>
    b.amount - a.amount || a.id.localeCompare(b.id);
  creditors.sort(byAmountDesc);
  debtors.sort(byAmountDesc);

  const transfers: Transfer[] = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const credit = creditors[ci];
    const debt = debtors[di];
    const amount = Math.min(credit.amount, debt.amount);
    if (amount > 0) {
      transfers.push({ fromId: debt.id, toId: credit.id, amountCents: amount });
    }
    credit.amount -= amount;
    debt.amount -= amount;
    if (credit.amount === 0) ci++;
    if (debt.amount === 0) di++;
  }
  return transfers;
}

export type Profitability = {
  totalIncomeCents: number;
  totalExpensesCents: number;
  netCents: number; // income − expenses; positive = profit
};

export function computeProfitability(transactions: BalanceTxn[]): Profitability {
  let income = 0;
  let expenses = 0;
  for (const tx of transactions) {
    if (tx.kind === "income") income += tx.amountCents;
    else expenses += tx.amountCents;
  }
  return {
    totalIncomeCents: income,
    totalExpensesCents: expenses,
    netCents: income - expenses,
  };
}
