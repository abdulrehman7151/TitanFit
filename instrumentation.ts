/**
 * Runs once when the server starts (every deploy / cold start), so the
 * GymSignup.role migration does not depend on someone logging in first.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { ensureRoleColumn } = await import("@/lib/role-migration");
    await ensureRoleColumn();
    console.log("GymSignup.role column ensured (existing rows backfilled to 'owner').");
  } catch (error) {
    // Never crash startup; login/admin checks retry the migration and
    // /api/health/role reports the exact failure.
    console.error("GymSignup.role migration failed at startup:", error);
  }
}
