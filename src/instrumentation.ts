/**
 * Next.js instrumentation hook — runs once when the server process starts,
 * after the entrypoint has applied migrations. Used to bootstrap the first
 * admin account on a fresh database (no-op once any user exists).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { bootstrapAdmin } = await import("@/lib/bootstrap-admin");
    await bootstrapAdmin();
  } catch (err) {
    // Don't take the server down if bootstrap fails — log and carry on so the
    // issue can be fixed via env vars + redeploy.
    console.error("Admin bootstrap failed:", err);
  }
}
