/**
 * Shared vocabulary for server actions.
 *
 * Every action returns a discriminated result rather than throwing, so the
 * client can surface a French message in a toast. These types were previously
 * redeclared verbatim in each action file.
 */
import type { ZodError } from "zod";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** For actions that return data on success, e.g. the id of a created row. */
export type ActionResultWith<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Standard messages reused across actions. */
export const UNAUTHORIZED = "Non autorisé";
export const INVALID_INPUT = "Données invalides";

/**
 * The first validation message from a failed `safeParse`, which is what the UI
 * shows. Falls back to a generic message if zod produced no issues.
 */
export function firstIssue(error: ZodError): string {
  return error.issues[0]?.message ?? INVALID_INPUT;
}
