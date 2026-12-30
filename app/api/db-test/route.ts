import { NextResponse } from "next/server";

/**
 * Removed: this was a development database-connectivity probe. It must
 * not exist in production (it exposed database error details to any
 * signed-in account). Kept as a 404 stub so the route stays closed.
 */
export async function GET() {
  return NextResponse.json({ message: "Not found." }, { status: 404 });
}
