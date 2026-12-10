import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { postDueExpenses } from "@/lib/recurring-db";
import { parisToday } from "@/lib/recurring";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/lib/recurring-db", async (original) => ({
  ...(await original<typeof import("@/lib/recurring-db")>()),
  postDueExpenses: vi.fn(),
}));
vi.mock("@/lib/recurring", async (original) => ({
  ...(await original<typeof import("@/lib/recurring")>()),
  parisToday: vi.fn(() => "2027-01-05"),
}));

const HOUR = 60 * 60 * 1000;
const post = vi.mocked(postDueExpenses);
const nothing = { posted: 0, late: 0, failed: 0 };

describe("recurring timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    // Not whatever the shell running the tests happens to have.
    vi.stubEnv("RECURRING_POSTING", "on");
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    post.mockReset().mockResolvedValue(nothing);
    vi.mocked(parisToday).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    delete (globalThis as { recurringTimer?: unknown }).recurringTimer;
  });

  async function start() {
    const { startRecurringTimer } = await import("@/lib/recurring-timer");
    startRecurringTimer();
    await vi.advanceTimersByTimeAsync(0);
    return startRecurringTimer;
  }

  it("posts at once, then every hour, with a single timer", async () => {
    const startAgain = await start();
    startAgain();
    expect(post).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * HOUR);
    expect(post).toHaveBeenCalledTimes(3);
  });

  it.each(["off", " OFF "])("does nothing when set to %j", async (value) => {
    vi.stubEnv("RECURRING_POSTING", value);
    await start();
    await vi.advanceTimersByTimeAsync(2 * HOUR);
    expect(post).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "on"])("posts when set to %j", async (value) => {
    vi.stubEnv("RECURRING_POSTING", value);
    await start();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("keeps going after a failed run", async () => {
    post.mockRejectedValueOnce(new Error("database is down"));
    await start();
    expect(console.error).toHaveBeenCalledWith(
      "[recurring] run failed: database is down",
    );
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("treats an unusable date as a failed run", async () => {
    vi.mocked(parisToday).mockImplementationOnce(() => {
      throw new Error("Unexpected date format");
    });
    await start();
    expect(post).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      "[recurring] run failed: Unexpected date format",
    );
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("skips ticks during a run, and reports the overlap once", async () => {
    let finish = () => {};
    post.mockReturnValueOnce(
      new Promise((resolve) => (finish = () => resolve(nothing))),
    );
    await start();
    await vi.advanceTimersByTimeAsync(3 * HOUR);
    expect(post).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(
      "[recurring] previous run still in progress, skipping",
    );
    finish();
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(post).toHaveBeenCalledTimes(2);
  });
});
