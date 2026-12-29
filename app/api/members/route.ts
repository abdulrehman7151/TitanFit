import {
  GymPlan,
  MemberFeeStatus,
  Prisma,
} from "@/app/generated/prisma/client";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

function parseGymPlan(value: unknown): GymPlan | null {
  switch (value) {
    case GymPlan.MONTHLY:
      return GymPlan.MONTHLY;
    case GymPlan.QUARTERLY:
      return GymPlan.QUARTERLY;
    case GymPlan.HALF_YEARLY:
      return GymPlan.HALF_YEARLY;
    case GymPlan.YEARLY:
      return GymPlan.YEARLY;
    default:
      return null;
  }
}

function parseFeeStatus(value: unknown): MemberFeeStatus | null {
  switch (value) {
    case MemberFeeStatus.PAID:
      return MemberFeeStatus.PAID;
    case MemberFeeStatus.UNPAID:
      return MemberFeeStatus.UNPAID;
    default:
      return null;
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid form data." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      { message: "Please complete all registration fields." },
      { status: 400 }
    );
  }

  const input = body as Record<string, unknown>;
  const gymPlan = parseGymPlan(input.gymPlan ?? GymPlan.MONTHLY);
  const phoneNumber =
    typeof input.phoneNumber === "string" ? input.phoneNumber.trim() : "";
  const phoneDigits = phoneNumber.replace(/\D/g, "");

  if (
    typeof input.name !== "string" ||
    input.name.trim().length === 0 ||
    input.name.trim().length > 120 ||
    typeof input.fatherName !== "string" ||
    input.fatherName.trim().length === 0 ||
    input.fatherName.trim().length > 120 ||
    phoneNumber.length > 32 ||
    !/^[+()\d\s-]+$/.test(phoneNumber) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15 ||
    !gymPlan
  ) {
    return NextResponse.json(
      { message: "Enter valid member details and choose a gym plan." },
      { status: 400 }
    );
  }

  try {
    const member = await prisma.gymMember.create({
      data: {
        gymOwnerId: user.id,
        name: input.name.trim(),
        fatherName: input.fatherName.trim(),
        phoneNumber,
        gymPlan,
      },
      select: { id: true },
    });

    return NextResponse.json(
      { id: member.id, message: "Member registered successfully." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unable to register gym member:", error);
    return NextResponse.json(
      { message: "Unable to register this member. Please try again." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid update data." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      { message: "A member and fee status are required." },
      { status: 400 }
    );
  }

  const input = body as Record<string, unknown>;
  const feeStatus = parseFeeStatus(input.feeStatus);
  const memberId = typeof input.id === "string" ? input.id : "";
  const paymentAmount =
    typeof input.amount === "string" ? input.amount.trim() : "";
  if (
    memberId.length === 0 ||
    memberId.length > 191 ||
    !feeStatus
  ) {
    return NextResponse.json(
      { message: "Choose a valid member and fee status." },
      { status: 400 }
    );
  }

  if (
    feeStatus === MemberFeeStatus.PAID &&
    (!/^\d{1,10}(?:\.\d{1,2})?$/.test(paymentAmount) ||
      Number(paymentAmount) <= 0)
  ) {
    return NextResponse.json(
      { message: "Enter a valid payment amount greater than zero." },
      { status: 400 }
    );
  }

  try {
    if (feeStatus === MemberFeeStatus.PAID) {
      const lastPaidAt = new Date();
      const updatedCount = await prisma.$transaction(async (transaction) => {
        const updatedMember = await transaction.gymMember.updateMany({
          where: {
            id: memberId,
            gymOwnerId: user.id,
            feeStatus: MemberFeeStatus.UNPAID,
          },
          data: { feeStatus, lastPaidAt },
        });

        if (updatedMember.count === 0) {
          return 0;
        }

        await transaction.gymPayment.create({
          data: {
            gymMemberId: memberId,
            amount: new Prisma.Decimal(paymentAmount),
            paidAt: lastPaidAt,
          },
        });
        return updatedMember.count;
      });

      if (updatedCount === 0) {
        return NextResponse.json(
          {
            message:
              "Member not found or fee status has changed. Refresh and retry.",
          },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          message: "Payment recorded and fee status updated.",
          lastPaidAt: lastPaidAt.toISOString(),
          amount: paymentAmount,
        }
      );
    }

    const result = await prisma.gymMember.updateMany({
      where: { id: memberId, gymOwnerId: user.id },
      data: { feeStatus },
    });

    if (result.count === 0) {
      return NextResponse.json({ message: "Member not found." }, { status: 404 });
    }

    return NextResponse.json({
      message: "Fee status updated.",
    });
  } catch (error) {
    console.error("Unable to update member fee status:", error);
    return NextResponse.json(
      { message: "Unable to update this fee status. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid delete data." },
      { status: 400 }
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("id" in body) ||
    typeof body.id !== "string" ||
    body.id.length === 0 ||
    body.id.length > 191
  ) {
    return NextResponse.json(
      { message: "Choose a valid member to delete." },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.gymMember.deleteMany({
      where: { id: body.id, gymOwnerId: user.id },
    });

    if (result.count === 0) {
      return NextResponse.json({ message: "Member not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Member deleted successfully." });
  } catch (error) {
    console.error("Unable to delete gym member:", error);
    return NextResponse.json(
      { message: "Unable to delete this member. Please try again." },
      { status: 500 }
    );
  }
}
