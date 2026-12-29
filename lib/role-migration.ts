import prisma from "@/lib/prisma";

let roleColumnEnsured: Promise<void> | null = null;

/**
 * GymSignup.role is the single source of truth for access:
 * 'owner' (default for every existing and new signup) or 'admin'
 * (set manually in the database by the platform owner only).
 * Adds the column if missing and backfills existing rows to 'owner'.
 */
export async function ensureRoleColumn() {
  if (!roleColumnEnsured) {
    roleColumnEnsured = (async () => {
      // Resolve the real table name case-insensitively: TiDB/MySQL table
      // names can differ in case from the Prisma model name, and a
      // case-sensitive information_schema check would wrongly report
      // the column missing (or ALTER a non-existent table).
      const tables = await prisma.$queryRawUnsafe<{ TABLE_NAME: string; db: string }[]>(
        `SELECT TABLE_NAME, DATABASE() AS db FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'gymsignup' LIMIT 1`
      );
      const table = tables[0]?.TABLE_NAME;
      if (!table) {
        throw new Error(
          `GymSignup table not found in database "${tables[0]?.db ?? "unknown"}"`
        );
      }
      const quoted = "`" + table.replaceAll("`", "``") + "`";
      const columnExists = async () => {
        const rows = await prisma.$queryRawUnsafe<{ c: number | bigint }[]>(
          `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND LOWER(COLUMN_NAME) = 'role'`,
          table
        );
        return Number(rows[0]?.c ?? 0) > 0;
      };
      if (!(await columnExists())) {
        try {
          await prisma.$executeRawUnsafe(
            `ALTER TABLE ${quoted} ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'owner'`
          );
        } catch (error) {
          // Another instance may have added it concurrently; re-check.
          if (!(await columnExists())) throw error;
        }
      }
      if (!(await columnExists())) {
        throw new Error(`role column still missing on ${table} after ALTER`);
      }
      await prisma.$executeRawUnsafe(
        `UPDATE ${quoted} SET role = 'owner' WHERE role IS NULL OR role = ''`
      );
      // Role in GymSignup replaces the old separate SuperAdmin table.
      // Best-effort: a DROP privilege failure must not undo the column.
      try {
        await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS SuperAdmin`);
      } catch (error) {
        console.error("Dropping legacy SuperAdmin table failed:", error);
      }
    })().catch((error) => {
      roleColumnEnsured = null;
      throw error;
    });
  }
  return roleColumnEnsured;
}

