import { NextResponse } from "next/server";
import { expirePaidMembers } from "@/lib/member-fees";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error("CRON_SECRET is not configured.");
    return NextResponse.json(
      { message: "Scheduled fee expiry is not configured." },
      { status: 500 }
    );
  }

  if (authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await expirePaidMembers();
    return NextResponse.json({ expiredMembers: result.count });
  } catch (error) {
    console.error("Unable to expire paid member fees:", error);
    return NextResponse.json(
      { message: "Unable to process fee expiry." },
      { status: 500 }
    );
  }
}
