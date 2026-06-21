import type { DateParts, SavedLoveEvent } from "../types";
import { buildLocalDateTime, formatDateDisplay, getCalendarDayDifference, getDaysInMonth } from "./dateTime";

export type LoveMilestoneKind = "day" | "anniversary" | "second";

export type LoveMilestoneItem = {
  id: string;
  kind: LoveMilestoneKind;
  label: string;
  remainingLabel: string;
  targetDateLabel: string;
  targetTimeMs: number;
  notificationKey: string;
};

export type LoveMilestoneGroups = {
  visibleDayMilestones: LoveMilestoneItem[];
  visibleAnniversaryMilestones: LoveMilestoneItem[];
  visibleSecondMilestones: LoveMilestoneItem[];
  hiddenMilestones: LoveMilestoneItem[];
};

const DAY_MILESTONE_COUNTS = [
  50,
  100,
  200,
  300,
  500,
  1000,
  ...Array.from({ length: 29 }, (_, index) => (index + 2) * 1000),
];

const SECOND_MILESTONE_COUNTS = [
  100_000,
  500_000,
  1_000_000,
  2_000_000,
  3_000_000,
  4_000_000,
  5_000_000,
  10_000_000,
  20_000_000,
  30_000_000,
  40_000_000,
  50_000_000,
  ...Array.from({ length: 9 }, (_, index) => (index + 1) * 100_000_000),
  1_000_000_000,
  10_000_000_000,
];
const ANNIVERSARY_MILESTONE_YEAR_LIMIT = 100;

function toDateParts(date: Date): DateParts {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

function addCalendarDays(dateParts: DateParts, dayOffset: number): DateParts {
  return toDateParts(new Date(dateParts.year, dateParts.month - 1, dateParts.day + dayOffset));
}

function addCalendarYears(dateParts: DateParts, yearOffset: number): DateParts {
  const targetYear = dateParts.year + yearOffset;
  const targetMonth = dateParts.month;

  return {
    year: targetYear,
    month: targetMonth,
    day: Math.min(dateParts.day, getDaysInMonth(targetYear, targetMonth)),
  };
}

function getStartOfDayTimeMs(dateParts: DateParts) {
  return new Date(dateParts.year, dateParts.month - 1, dateParts.day).getTime();
}

function getTodayParts(nowDateTime: Date): DateParts {
  return {
    year: nowDateTime.getFullYear(),
    month: nowDateTime.getMonth() + 1,
    day: nowDateTime.getDate(),
  };
}

function formatDDay(daysRemaining: number) {
  return daysRemaining === 0 ? "D-Day" : `D-${daysRemaining.toLocaleString("ko-KR")}`;
}

function formatRemainingSeconds(remainingMilliseconds: number) {
  return Math.floor(Math.max(0, remainingMilliseconds / 1000)).toLocaleString("ko-KR");
}

function formatSecondMilestoneLabel(seconds: number) {
  return seconds === 10_000_000_000 ? "100억초" : `${seconds.toLocaleString("ko-KR")}초`;
}

function sortMilestonesByTarget(firstMilestone: LoveMilestoneItem, secondMilestone: LoveMilestoneItem) {
  return firstMilestone.targetTimeMs - secondMilestone.targetTimeMs;
}

function buildDayMilestones(event: SavedLoveEvent, nowDateTime: Date): LoveMilestoneItem[] {
  const todayParts = getTodayParts(nowDateTime);

  return DAY_MILESTONE_COUNTS.flatMap((dayCount) => {
    const targetDateParts = addCalendarDays(event.selectedDate, dayCount - 1);
    const daysRemaining = getCalendarDayDifference(todayParts, targetDateParts);

    if (daysRemaining < 0) {
      return [];
    }

    return [
      {
        id: `love-day-${dayCount}`,
        kind: "day" as const,
        label: `${dayCount.toLocaleString("ko-KR")}일째`,
        remainingLabel: formatDDay(daysRemaining),
        targetDateLabel: formatDateDisplay(targetDateParts),
        targetTimeMs: getStartOfDayTimeMs(targetDateParts),
        notificationKey: `love:${event.id}:day:${dayCount}`,
      },
    ];
  });
}

function buildAnniversaryMilestones(event: SavedLoveEvent, nowDateTime: Date): LoveMilestoneItem[] {
  const todayParts = getTodayParts(nowDateTime);

  return Array.from({ length: ANNIVERSARY_MILESTONE_YEAR_LIMIT }, (_, index) => index + 1).flatMap((yearCount) => {
    const targetDateParts = addCalendarYears(event.selectedDate, yearCount);
    const daysRemaining = getCalendarDayDifference(todayParts, targetDateParts);

    if (daysRemaining < 0) {
      return [];
    }

    return [
      {
        id: `love-anniversary-${yearCount}`,
        kind: "anniversary" as const,
        label: `${yearCount.toLocaleString("ko-KR")}주년`,
        remainingLabel: formatDDay(daysRemaining),
        targetDateLabel: formatDateDisplay(targetDateParts),
        targetTimeMs: getStartOfDayTimeMs(targetDateParts),
        notificationKey: `love:${event.id}:anniversary:${yearCount}`,
      },
    ];
  });
}

function buildSecondMilestones(event: SavedLoveEvent, nowDateTime: Date): LoveMilestoneItem[] {
  const startTimeMs = buildLocalDateTime(event.selectedDate, event.selectedTime).getTime();
  const nowTimeMs = nowDateTime.getTime();

  return SECOND_MILESTONE_COUNTS.flatMap((secondCount) => {
    const targetTimeMs = startTimeMs + secondCount * 1000;
    const remainingMilliseconds = targetTimeMs - nowTimeMs;

    if (remainingMilliseconds < 0) {
      return [];
    }

    return [
      {
        id: `love-second-${secondCount}`,
        kind: "second" as const,
        label: formatSecondMilestoneLabel(secondCount),
        remainingLabel: `${formatRemainingSeconds(remainingMilliseconds)}초 남음`,
        targetDateLabel: formatDateDisplay(toDateParts(new Date(targetTimeMs))),
        targetTimeMs,
        notificationKey: `love:${event.id}:second:${secondCount}`,
      },
    ];
  });
}

export function getLoveMilestoneGroups(event: SavedLoveEvent, nowDateTime: Date): LoveMilestoneGroups {
  const dayMilestones = buildDayMilestones(event, nowDateTime).sort(sortMilestonesByTarget);
  const anniversaryMilestones = buildAnniversaryMilestones(event, nowDateTime).sort(sortMilestonesByTarget);
  const secondMilestones = buildSecondMilestones(event, nowDateTime).sort(sortMilestonesByTarget);

  return {
    visibleDayMilestones: dayMilestones.slice(0, 3),
    visibleAnniversaryMilestones: anniversaryMilestones.slice(0, 1),
    visibleSecondMilestones: secondMilestones.slice(0, 1),
    hiddenMilestones: [
      ...dayMilestones.slice(3),
      ...anniversaryMilestones.slice(1),
      ...secondMilestones.slice(1),
    ].sort(sortMilestonesByTarget),
  };
}
