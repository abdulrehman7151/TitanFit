import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ensureRoleColumn } from "@/lib/role-migration";

export const dynamic = "force-dynamic";

/**
 * Triggers the GymSignup.role migration and reports the result.
 * Returns only schema facts (database/table names, column presence,
 * role counts) — no user data, no secrets.
 */
export async function GET() {
  let migrationError: string | null = null;
  try {
    await ensureRoleColumn();
  } catch (error) {
    migrationError = error instanceof Error ? error.message : String(error);
  }

  try {
    const tables = await prisma.$queryRawUnsafe<
      { TABLE_NAME: string; db: string }[]
    >(
      `SELECT TABLE_NAME, DATABASE() AS db FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) IN ('gymsignup', 'superadmin')`
    );
    const gymTable = tables.find(
      (t) => t.TABLE_NAME.toLowerCase() === "gymsignup"
    )?.TABLE_NAME;
    const database = tables[0]?.db ?? null;

    let roleColumn = false;
    let owners: number | null = null;
    let admins: number | null = null;
    let total: number | null = null;

    if (gymTable) {
      const cols = await prisma.$queryRawUnsafe<{ c: number | bigint }[]>(
        `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND LOWER(COLUMN_NAME) = 'role'`,
        gymTable
      );
      roleColumn = Number(cols[0]?.c ?? 0) > 0;
      if (roleColumn) {
        const quoted = "`" + gymTable.replaceAll("`", "``") + "`";
        const counts = await prisma.$queryRawUnsafe<
          { total: number | bigint; owners: number | bigint; admins: number | bigint }[]
        >(
          `SELECT COUNT(*) AS total,
                  SUM(role = 'owner') AS owners,
                  SUM(role = 'admin') AS admins
           FROM ${quoted}`
        );
        total = Number(counts[0]?.total ?? 0);
        owners = Number(counts[0]?.owners ?? 0);
        admins = Number(counts[0]?.admins ?? 0);
      }
    }

    return NextResponse.json(
      {
        ok: roleColumn && !migrationError,
        database,
        gymTable: gymTable ?? null,
        roleColumn,
        total,
        owners,
        admins,
        superAdminTableExists: tables.some(
          (t) => t.TABLE_NAME.toLowerCase() === "superadmin"
        ),
        migrationError,
      },
      { status: roleColumn ? 200 : 500 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        migrationError,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
