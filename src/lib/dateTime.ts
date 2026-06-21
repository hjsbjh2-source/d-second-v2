import type { CalendarDay, DateParts, LoveSecondMetrics, PromiseSecondMetrics, TimeParts } from "../types";
import { isRecord } from "./common";

const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

export function getTodayParts(): DateParts {
  const today = new Date();

  return {
    year: today.getFullYear(),
    month: today.getMonth() + 1,
    day: today.getDate(),
  };
}

export function getDefaultTimeParts(): TimeParts {
  return {
    hour: 20,
    minute: 0,
    second: 0,
  };
}

export function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

export function normalizeDateParts(dateParts: DateParts): DateParts {
  const maxDay = getDaysInMonth(dateParts.year, dateParts.month);

  return {
    ...dateParts,
    day: Math.min(dateParts.day, maxDay),
  };
}

export function areSameDateParts(firstDate: DateParts | null, secondDate: DateParts | null) {
  return (
    firstDate?.year === secondDate?.year &&
    firstDate?.month === secondDate?.month &&
    firstDate?.day === secondDate?.day
  );
}

export function compareDateParts(firstDate: DateParts, secondDate: DateParts) {
  return (
    Date.UTC(firstDate.year, firstDate.month - 1, firstDate.day) -
    Date.UTC(secondDate.year, secondDate.month - 1, secondDate.day)
  );
}

export function isDateBefore(firstDate: DateParts, secondDate: DateParts) {
  return compareDateParts(firstDate, secondDate) < 0;
}

export function clampDatePartsToMin(dateParts: DateParts, minDate: DateParts | null) {
  return minDate && isDateBefore(dateParts, minDate) ? minDate : dateParts;
}

export function isValidDateParts(value: unknown): value is DateParts {
  if (!isRecord(value)) {
    return false;
  }

  const { year, month, day } = value;

  return (
    typeof year === "number" &&
    typeof month === "number" &&
    typeof day === "number" &&
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= 1900 &&
    year <= 2100 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= getDaysInMonth(year, month)
  );
}

export function isValidTimeParts(value: unknown): value is TimeParts {
  if (!isRecord(value)) {
    return false;
  }

  const { hour, minute, second } = value;

  return (
    typeof hour === "number" &&
    typeof minute === "number" &&
    typeof second === "number" &&
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    Number.isInteger(second) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

export function clampIndex(index: number, maxIndex: number) {
  return Math.min(Math.max(index, 0), maxIndex);
}

export function formatDateDisplay(dateParts: DateParts | null) {
  if (!dateParts) {
    return "YYYY.MM.DD";
  }

  const dateText = [dateParts.year, dateParts.month, dateParts.day]
    .map((datePart) => String(datePart).padStart(2, "0"))
    .join(".");
  const weekdayLabel = WEEKDAY_LABELS[new Date(dateParts.year, dateParts.month - 1, dateParts.day).getDay()];

  return `${dateText} (${weekdayLabel})`;
}

export function formatDateKey(dateParts: DateParts) {
  return [dateParts.year, dateParts.month, dateParts.day]
    .map((datePart) => String(datePart).padStart(2, "0"))
    .join("-");
}

export function formatTimeDisplay(timeParts: TimeParts) {
  return [timeParts.hour, timeParts.minute, timeParts.second]
    .map((timePart) => String(timePart).padStart(2, "0"))
    .join(":");
}

export function buildLocalDateTime(dateParts: DateParts, timeParts: TimeParts) {
  return new Date(dateParts.year, dateParts.month - 1, dateParts.day, timeParts.hour, timeParts.minute, timeParts.second);
}

export function isFutureDateTime(dateParts: DateParts, timeParts: TimeParts, nowDateTime = new Date()) {
  return buildLocalDateTime(dateParts, timeParts).getTime() > nowDateTime.getTime();
}

export function getElapsedMilliseconds(startDateTime: Date, nowDateTime: Date) {
  return Math.max(0, nowDateTime.getTime() - startDateTime.getTime());
}

export function getCalendarDayDifference(startDateParts: DateParts, endDateParts: DateParts) {
  const startDateTime = Date.UTC(startDateParts.year, startDateParts.month - 1, startDateParts.day);
  const endDateTime = Date.UTC(endDateParts.year, endDateParts.month - 1, endDateParts.day);

  return Math.floor((endDateTime - startDateTime) / 86_400_000);
}

export function getLoveSecondMetrics(
  selectedDate: DateParts,
  selectedTime: TimeParts,
  nowDateTime: Date,
): LoveSecondMetrics {
  const startDateTime = buildLocalDateTime(selectedDate, selectedTime);
  const todayDateParts = {
    year: nowDateTime.getFullYear(),
    month: nowDateTime.getMonth() + 1,
    day: nowDateTime.getDate(),
  };

  return {
    elapsedMilliseconds: getElapsedMilliseconds(startDateTime, nowDateTime),
    dayCount: Math.max(1, getCalendarDayDifference(selectedDate, todayDateParts) + 1),
  };
}

export function getPromiseSecondMetrics(
  selectedDate: DateParts,
  selectedTime: TimeParts,
  nowDateTime: Date,
): PromiseSecondMetrics {
  const targetDateTime = buildLocalDateTime(selectedDate, selectedTime);
  const targetTimeMs = targetDateTime.getTime();
  const nowTimeMs = nowDateTime.getTime();
  const todayDateParts = {
    year: nowDateTime.getFullYear(),
    month: nowDateTime.getMonth() + 1,
    day: nowDateTime.getDate(),
  };

  return {
    remainingMilliseconds: Math.max(0, targetTimeMs - nowTimeMs),
    elapsedAfterTargetMilliseconds: Math.max(0, nowTimeMs - targetTimeMs),
    dayDifference: getCalendarDayDifference(todayDateParts, selectedDate),
    isPastTarget: nowTimeMs > targetTimeMs,
  };
}

export function formatElapsedSeconds(elapsedMilliseconds: number) {
  return (elapsedMilliseconds / 1000).toLocaleString("ko-KR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

export function formatLoveDayCount(dayCount: number) {
  return `${dayCount.toLocaleString("ko-KR")}일째`;
}

export function formatPromiseDayCount(dayDifference: number) {
  if (dayDifference === 0) {
    return "D-Day";
  }

  if (dayDifference > 0) {
    return `D-${dayDifference.toLocaleString("ko-KR")}`;
  }

  return `D+${Math.abs(dayDifference).toLocaleString("ko-KR")}`;
}

export function buildCalendarDays(dateParts: DateParts) {
  const firstDay = new Date(dateParts.year, dateParts.month - 1, 1);
  const firstCell = new Date(dateParts.year, dateParts.month - 1, 1 - firstDay.getDay());

  return Array.from({ length: 42 }, (_, index): CalendarDay => {
    const date = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate() + index);
    const itemDateParts = {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    };

    return {
      dateParts: itemDateParts,
      key: formatDateKey(itemDateParts),
      dayNumber: itemDateParts.day,
      isCurrentMonth: itemDateParts.month === dateParts.month,
    };
  });
}

export function shiftMonth(dateParts: DateParts, monthOffset: number): DateParts {
  const shiftedDate = new Date(dateParts.year, dateParts.month - 1 + monthOffset, 1);

  return normalizeDateParts({
    year: shiftedDate.getFullYear(),
    month: shiftedDate.getMonth() + 1,
    day: dateParts.day,
  });
}
