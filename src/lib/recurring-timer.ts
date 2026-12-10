import "server-only";
import { db } from "@/db";
import { parisToday } from "@/lib/recurring";
import { describeError, postDueExpenses } from "@/lib/recurring-db";

const HOUR_MS = 60 * 60 * 1000;

const globalForTimer = globalThis as unknown as {
  recurringTimer?: ReturnType<typeof setInterval>;
};

/** Read on every run. Unset means on: only an explicit "off" stops posting. */
export function postingIsOff(): boolean {
  return process.env.RECURRING_POSTING?.trim().toLowerCase() === "off";
}

let running = false;
let overlapLogged = false;

async function run(): Promise<void> {
  if (postingIsOff()) return;
  if (running) {
    // An hour without finishing is a hang, and posting has stopped. Say so
    // once, not every hour.
    if (!overlapLogged) {
      console.error("[recurring] previous run still in progress, skipping");
      overlapLogged = true;
    }
    return;
  }

  running = true;
  try {
    const today = parisToday();
    const { posted, late, failed } = await postDueExpenses(db, today);
    if (posted || late || failed) {
      console.log(
        `[recurring] ${today} posted=${posted} late=${late} failed=${failed}`,
      );
    }
  } catch (err) {
    console.error(`[recurring] run failed: ${describeError(err)}`);
  } finally {
    running = false;
    overlapLogged = false;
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
