import "server-only";
import { db } from "@/db";
import { parisToday } from "@/lib/recurring";
import { describeError, postDueExpenses } from "@/lib/recurring-db";

const HOUR_MS = 60 * 60 * 1000;

const globalForTimer = globalThis as unknown as {
  recurringTimer?: ReturnType<typeof setInterval>;
};

/** Read on every run. Unset means on: only an explicit "off" stops posting. */
function postingIsOff(): boolean {
  return process.env.RECURRING_POSTING?.trim().toLowerCase() === "off";
}

let running = false;

async function run(): Promise<void> {
  if (postingIsOff() || running) return;
  running = true;
  const today = parisToday();
  try {
    const { posted, late, failed } = await postDueExpenses(db, today);
    if (posted || late || failed) {
      console.log(
        `[recurring] ${today} posted=${posted} late=${late} failed=${failed}`,
      );
    }
  } catch (err) {
    console.error(`[recurring] ${today} run failed: ${describeError(err)}`);
  } finally {
    running = false;
  }
}

/**
 * Post due recurring expenses now, then every hour for as long as the server
 * lives. Returns without waiting for the first run: Next doesn't serve
 * requests until `register` has finished.
 */
export function startRecurringTimer(): void {
  if (globalForTimer.recurringTimer) return;
  console.log(`[recurring] posting is ${postingIsOff() ? "off" : "on"}`);
  globalForTimer.recurringTimer = setInterval(run, HOUR_MS);
  globalForTimer.recurringTimer.unref();
  void run();
}
