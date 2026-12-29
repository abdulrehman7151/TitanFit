export type MemberActivityStatus = "ACTIVE" | "INACTIVE";
export type MemberFeeStatusValue = "PAID" | "UNPAID";

function addUtcMonths(date: Date, months: number) {
  const monthIndex = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(date.getUTCDate(), lastDayOfMonth);

  return new Date(
    Date.UTC(
      year,
      month,
      day,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds()
    )
  );
}

export function getInactiveThreshold(now = new Date()) {
  return addUtcMonths(now, -2);
}

export function getMemberActivityStatus(
  feeStatus: MemberFeeStatusValue,
  lastPaidAt: Date | string | null,
  createdAt: Date | string,
  now = new Date()
): MemberActivityStatus {
  if (feeStatus === "PAID") {
    return "ACTIVE";
  }

  const lastActivityDate = new Date(lastPaidAt ?? createdAt);
  const inactiveAt = addUtcMonths(lastActivityDate, 2);

  return now.getTime() >= inactiveAt.getTime() ? "INACTIVE" : "ACTIVE";
}
