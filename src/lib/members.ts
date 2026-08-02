import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";

export type Member = { id: string; name: string; sharesCosts: boolean };

/** All members, used to populate payer/receiver selects and split balances. */
export async function getMembers(): Promise<Member[]> {
  return db
    .select({ id: user.id, name: user.name, sharesCosts: user.sharesCosts })
    .from(user)
    .orderBy(asc(user.name));
}
