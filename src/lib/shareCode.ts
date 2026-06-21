import {
  ABSTINENCE_CARD_DEFAULT_MESSAGE,
  ABSTINENCE_CARD_DEFAULT_TITLE,
  CARD_SHARE_CODE_PREFIX,
  CUSTOM_CARD_DEFAULT_MESSAGE,
  CUSTOM_CARD_DEFAULT_TITLE,
  DAILY_CARD_DEFAULT_MESSAGE,
  DAILY_CARD_DEFAULT_TITLE,
  EXAM_CARD_DEFAULT_MESSAGE,
  EXAM_CARD_DEFAULT_TITLE,
  FANDOM_CARD_DEFAULT_MESSAGE,
  FANDOM_CARD_DEFAULT_TITLE,
  PET_CARD_DEFAULT_MESSAGE,
  PET_CARD_DEFAULT_TITLE,
  PROMISE_CARD_DEFAULT_MESSAGE,
  PROMISE_CARD_DEFAULT_TITLE,
  SECOND_CARD_DEFAULT_MESSAGE,
  SECOND_CARD_DEFAULT_TITLE,
  SECOND_CARD_MESSAGE_MAX_LENGTH,
  SECOND_CARD_TITLE_MAX_LENGTH,
} from "../constants";
import type {
  AbstinenceEventMode,
  DailySleepDayOffset,
  EventCategoryId,
  FandomEventMode,
  ImportedLoveEventInput,
  SavedEvent,
  SavedEventCountMode,
  SharedLoveEventPayload,
  SimpleEventCategoryId,
} from "../types";
import { isRecord } from "./common";
import { isValidDateParts, isValidTimeParts } from "./dateTime";
import { normalizeCardBackgroundDimOpacity, normalizeCardTextOffsetY } from "./cardPresentation";
import { normalizeCardText } from "./cardText";

function getShareTextDefaults(eventType: EventCategoryId) {
  switch (eventType) {
    case "custom":
      return {
        title: CUSTOM_CARD_DEFAULT_TITLE,
        message: CUSTOM_CARD_DEFAULT_MESSAGE,
      };
    case "daily":
      return {
        title: DAILY_CARD_DEFAULT_TITLE,
        message: DAILY_CARD_DEFAULT_MESSAGE,
      };
    case "exam":
      return {
        title: EXAM_CARD_DEFAULT_TITLE,
        message: EXAM_CARD_DEFAULT_MESSAGE,
      };
    case "pet":
      return {
        title: PET_CARD_DEFAULT_TITLE,
        message: PET_CARD_DEFAULT_MESSAGE,
      };
    case "fandom":
      return {
        title: FANDOM_CARD_DEFAULT_TITLE,
        message: FANDOM_CARD_DEFAULT_MESSAGE,
      };
    case "abstinence":
      return {
        title: ABSTINENCE_CARD_DEFAULT_TITLE,
        message: ABSTINENCE_CARD_DEFAULT_MESSAGE,
      };
    case "promise":
      return {
        title: PROMISE_CARD_DEFAULT_TITLE,
        message: PROMISE_CARD_DEFAULT_MESSAGE,
      };
    default:
      return {
        title: SECOND_CARD_DEFAULT_TITLE,
        message: SECOND_CARD_DEFAULT_MESSAGE,
      };
  }
}

function getDefaultShareCountMode(eventType: EventCategoryId): SavedEventCountMode {
  return eventType === "daily" ||
    eventType === "exam" ||
    eventType === "promise" ||
    eventType === "travel" ||
    eventType === "military" ||
    eventType === "performance" ||
    eventType === "sports" ||
    eventType === "birthday" ||
    eventType === "yearLeft" ||
    eventType === "goal" ||
    eventType === "payday" ||
    eventType === "cardPayment" ||
    eventType === "graduation" ||
    eventType === "vacation"
    ? "down"
    : "up";
}

function normalizeShareCountMode(value: unknown, fallback: SavedEventCountMode): SavedEventCountMode {
  return value === "down" || value === "up" ? value : fallback;
}

function normalizeShareFandomMode(value: unknown): FandomEventMode {
  return value === "debut" || value === "comeback" || value === "fanSince" ? value : "fanSince";
}

function normalizeShareAbstinenceMode(value: unknown): AbstinenceEventMode {
  return value === "sober" || value === "smokeFree" ? value : "smokeFree";
}

function normalizeShareDailySleepDayOffset(value: unknown): DailySleepDayOffset {
  return value === 1 ? 1 : 0;
}

function normalizeShareNonNegativeInteger(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;
}

const SIMPLE_SHARE_EVENT_CATEGORY_IDS: SimpleEventCategoryId[] = [
  "travel",
  "military",
  "solo",
  "performance",
  "sports",
  "friendship",
  "birthday",
  "death",
  "yearLeft",
  "goal",
  "hobby",
  "diet",
  "payday",
  "cardPayment",
  "graduation",
  "vacation",
];

function isSimpleShareEventCategoryId(value: unknown): value is SimpleEventCategoryId {
  return typeof value === "string" && SIMPLE_SHARE_EVENT_CATEGORY_IDS.includes(value as SimpleEventCategoryId);
}

function normalizeShareDetailText(value: unknown, maxLength: number) {
  if (typeof value !== "string") {
    return "";
  }

  return Array.from(value.replace(/\r\n?/g, "\n").split("\n").slice(0, 4).join("\n").trim())
    .slice(0, maxLength)
    .join("");
}

function normalizePromiseShareDetails(value: unknown) {
  if (!isRecord(value)) {
    return {
      when: "",
      where: "",
      withWhom: "",
      memo: "",
    };
  }

  return {
    when: normalizeShareDetailText(value.when, 80),
    where: normalizeShareDetailText(value.where, 80),
    withWhom: normalizeShareDetailText(value.withWhom, 80),
    memo: normalizeShareDetailText(value.memo, 160),
  };
}

function encodeTextToBase64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binaryValue = "";

  bytes.forEach((byte) => {
    binaryValue += String.fromCharCode(byte);
  });

  return btoa(binaryValue).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64UrlToText(value: string) {
  const paddedValue = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binaryValue = atob(paddedValue);
  const bytes = Uint8Array.from(binaryValue, (character) => character.charCodeAt(0));

  return new TextDecoder().decode(bytes);
}

export function createLoveCardShareCode(event: SavedEvent) {
  const textDefaults = getShareTextDefaults(event.eventType);
  const payload: SharedLoveEventPayload = {
    version: 1,
    eventType: event.eventType,
    title: normalizeCardText(event.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(event.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...event.selectedDate },
    selectedTime: { ...event.selectedTime },
    countMode: event.countMode,
    ...(event.eventType === "fandom"
      ? {
          fandomMode: event.fandomMode,
        }
      : {}),
    ...(event.eventType === "abstinence"
      ? {
          abstinenceMode: event.abstinenceMode,
          bestRecordDayCount: event.bestRecordDayCount,
          resetCount: event.resetCount,
        }
      : {}),
    ...(event.eventType === "exam"
      ? {
          focusDurationMs: event.focusDurationMs,
        }
      : {}),
    ...(event.eventType === "daily"
      ? {
          sleepTime: { ...event.sleepTime },
          sleepDayOffset: event.sleepDayOffset,
        }
      : {}),
    ...(event.eventType === "promise"
      ? {
          promiseDetails: normalizePromiseShareDetails(event.promiseDetails),
        }
      : {}),
    textOffsetY: normalizeCardTextOffsetY(event.textOffsetY),
    backgroundDimOpacity: normalizeCardBackgroundDimOpacity(event.backgroundDimOpacity),
  };

  return `${CARD_SHARE_CODE_PREFIX}${encodeTextToBase64Url(JSON.stringify(payload))}`;
}

export function parseLoveCardShareCode(value: string): ImportedLoveEventInput | null {
  const trimmedValue = value.trim();

  if (!trimmedValue.startsWith(CARD_SHARE_CODE_PREFIX)) {
    return null;
  }

  try {
    const parsedValue = JSON.parse(decodeBase64UrlToText(trimmedValue.slice(CARD_SHARE_CODE_PREFIX.length))) as unknown;

    if (
      !isRecord(parsedValue) ||
      parsedValue.version !== 1 ||
      (parsedValue.eventType !== "love" &&
        parsedValue.eventType !== "custom" &&
        parsedValue.eventType !== "daily" &&
        parsedValue.eventType !== "exam" &&
        parsedValue.eventType !== "pet" &&
        parsedValue.eventType !== "fandom" &&
        parsedValue.eventType !== "abstinence" &&
        parsedValue.eventType !== "promise" &&
        !isSimpleShareEventCategoryId(parsedValue.eventType))
    ) {
      return null;
    }

    if (!isValidDateParts(parsedValue.selectedDate) || !isValidTimeParts(parsedValue.selectedTime)) {
      return null;
    }

    if (parsedValue.eventType === "daily" && !isValidTimeParts(parsedValue.sleepTime)) {
      return null;
    }

    const textDefaults = getShareTextDefaults(parsedValue.eventType);
    const countMode = normalizeShareCountMode(
      parsedValue.countMode,
      parsedValue.eventType === "fandom" && parsedValue.fandomMode === "comeback"
        ? "down"
        : getDefaultShareCountMode(parsedValue.eventType),
    );

    return {
      eventType: parsedValue.eventType,
      title:
        typeof parsedValue.title === "string"
          ? normalizeCardText(parsedValue.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH)
          : textDefaults.title,
      message:
        typeof parsedValue.message === "string"
          ? normalizeCardText(parsedValue.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH)
          : textDefaults.message,
      selectedDate: { ...parsedValue.selectedDate },
      selectedTime: { ...parsedValue.selectedTime },
      countMode,
      ...(parsedValue.eventType === "fandom"
        ? {
            fandomMode: normalizeShareFandomMode(parsedValue.fandomMode),
          }
        : {}),
      ...(parsedValue.eventType === "abstinence"
        ? {
            abstinenceMode: normalizeShareAbstinenceMode(parsedValue.abstinenceMode),
            bestRecordDayCount: normalizeShareNonNegativeInteger(parsedValue.bestRecordDayCount),
            resetCount: normalizeShareNonNegativeInteger(parsedValue.resetCount),
          }
        : {}),
      ...(parsedValue.eventType === "exam"
        ? {
            focusDurationMs: normalizeShareNonNegativeInteger(parsedValue.focusDurationMs),
          }
        : {}),
      ...(parsedValue.eventType === "daily" && isValidTimeParts(parsedValue.sleepTime)
        ? {
            sleepTime: { ...parsedValue.sleepTime },
            sleepDayOffset: normalizeShareDailySleepDayOffset(parsedValue.sleepDayOffset),
          }
        : {}),
      ...(parsedValue.eventType === "promise"
        ? {
            promiseDetails: normalizePromiseShareDetails(parsedValue.promiseDetails),
          }
        : {}),
      textOffsetY: normalizeCardTextOffsetY(parsedValue.textOffsetY),
      backgroundDimOpacity: normalizeCardBackgroundDimOpacity(parsedValue.backgroundDimOpacity),
    };
  } catch {
    return null;
  }
}

export async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  document.body.append(textArea);
  textArea.focus();
  textArea.select();

  try {
    document.execCommand("copy");
  } finally {
    textArea.remove();
  }
}
