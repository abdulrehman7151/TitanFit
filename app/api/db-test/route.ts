import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET() {
    const user = await getAuthenticatedUser();
    if (!user) {
        return NextResponse.json(
            { success: false, message: "Authentication required." },
            { status: 401 }
        );
    }

    try {
        await prisma.$connect();

        const result = await prisma.$queryRaw`SELECT 1`;

        return NextResponse.json({
            success: true,
            message: "TiDB connected successfully!",
            result: JSON.stringify(result, (_, value) =>
                typeof value === "bigint" ? value.toString() : value
            ),
        });

    } catch (error) {
        console.error("Database error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Database connection failed",
                error: error instanceof Error ? error.message : "Unknown error",
            },
            { status: 500 }
        );
    }
}