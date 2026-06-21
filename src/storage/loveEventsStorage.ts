import {
  ABSTINENCE_CARD_DEFAULT_MESSAGE,
  ABSTINENCE_CARD_DEFAULT_TITLE,
  CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
  CARD_TEXT_OFFSET_Y_DEFAULT,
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
  SAVED_LOVE_EVENTS_STORAGE_KEY,
  SAVED_LOVE_EVENTS_STORAGE_VERSION,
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
  PromiseDetailFields,
  SavedCustomEvent,
  SavedDailyEvent,
  SavedEventCountMode,
  SavedExamEvent,
  SavedAbstinenceEvent,
  SavedEvent,
  SavedFandomEvent,
  SavedLoveEvent,
  SavedLoveEventsStorage,
  SavedPetEvent,
  SavedPromiseEvent,
  SavedSimpleEvent,
  SaveCustomEventInput,
  SaveDailyEventInput,
  SaveEventInput,
  SaveExamEventInput,
  SaveAbstinenceEventInput,
  SaveFandomEventInput,
  SaveLoveEventInput,
  SavePetEventInput,
  SavePromiseEventInput,
  SaveSimpleEventInput,
  SimpleEventCategoryId,
} from "../types";
import { createLocalId, isRecord } from "../lib/common";
import { isValidDateParts, isValidTimeParts } from "../lib/dateTime";
import {
  normalizeCardBackgroundDimOpacity,
  normalizeCardBackgroundPhoto,
  normalizeCardTextOffsetY,
} from "../lib/cardPresentation";
import { normalizeCardText, normalizeStoredText } from "../lib/cardText";

function getEventTextDefaults(eventType: EventCategoryId) {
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

function getDefaultCountMode(eventType: EventCategoryId): SavedEventCountMode {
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

function normalizeCountMode(value: unknown, fallback: SavedEventCountMode): SavedEventCountMode {
  return value === "down" || value === "up" ? value : fallback;
}

function normalizeFandomMode(value: unknown): FandomEventMode {
  return value === "debut" || value === "comeback" || value === "fanSince" ? value : "fanSince";
}

function normalizeAbstinenceMode(value: unknown): AbstinenceEventMode {
  return value === "sober" || value === "smokeFree" ? value : "smokeFree";
}

function normalizeDailySleepDayOffset(value: unknown): DailySleepDayOffset {
  return value === 1 ? 1 : 0;
}

function normalizeNonNegativeInteger(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;
}

const EMPTY_PROMISE_DETAILS: PromiseDetailFields = {
  when: "",
  where: "",
  withWhom: "",
  memo: "",
};

const SIMPLE_EVENT_CATEGORY_IDS: SimpleEventCategoryId[] = [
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

function isSimpleEventCategoryId(value: unknown): value is SimpleEventCategoryId {
  return typeof value === "string" && SIMPLE_EVENT_CATEGORY_IDS.includes(value as SimpleEventCategoryId);
}

function normalizePromiseDetailText(value: unknown, maxLength: number) {
  if (typeof value !== "string") {
    return "";
  }

  return Array.from(value.replace(/\r\n?/g, "\n").split("\n").slice(0, 4).join("\n").trim())
    .slice(0, maxLength)
    .join("");
}

function normalizePromiseDetails(value: unknown): PromiseDetailFields {
  if (!isRecord(value)) {
    return { ...EMPTY_PROMISE_DETAILS };
  }

  return {
    when: normalizePromiseDetailText(value.when, 80),
    where: normalizePromiseDetailText(value.where, 80),
    withWhom: normalizePromiseDetailText(value.withWhom, 80),
    memo: normalizePromiseDetailText(value.memo, 160),
  };
}

export function createSavedLoveEvent(eventInput: SaveLoveEventInput): SavedLoveEvent {
  const textDefaults = getEventTextDefaults("love");

  return {
    id: createLocalId("love"),
    eventType: "love",
    countMode: "up",
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedCustomEvent(eventInput: SaveCustomEventInput): SavedCustomEvent {
  const textDefaults = getEventTextDefaults("custom");

  return {
    id: createLocalId("custom"),
    eventType: "custom",
    countMode: normalizeCountMode(eventInput.countMode, "up"),
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedDailyEvent(eventInput: SaveDailyEventInput): SavedDailyEvent {
  const textDefaults = getEventTextDefaults("daily");

  return {
    id: createLocalId("daily"),
    eventType: "daily",
    countMode: "down",
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    sleepTime: { ...eventInput.sleepTime },
    sleepDayOffset: normalizeDailySleepDayOffset(eventInput.sleepDayOffset),
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedExamEvent(eventInput: SaveExamEventInput): SavedExamEvent {
  const textDefaults = getEventTextDefaults("exam");

  return {
    id: createLocalId("exam"),
    eventType: "exam",
    countMode: "down",
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    focusDurationMs: normalizeNonNegativeInteger(eventInput.focusDurationMs),
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedPetEvent(eventInput: SavePetEventInput): SavedPetEvent {
  const textDefaults = getEventTextDefaults("pet");

  return {
    id: createLocalId("pet"),
    eventType: "pet",
    countMode: "up",
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedFandomEvent(eventInput: SaveFandomEventInput): SavedFandomEvent {
  const textDefaults = getEventTextDefaults("fandom");

  return {
    id: createLocalId("fandom"),
    eventType: "fandom",
    fandomMode: eventInput.fandomMode,
    countMode: eventInput.countMode,
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedAbstinenceEvent(eventInput: SaveAbstinenceEventInput): SavedAbstinenceEvent {
  const textDefaults = getEventTextDefaults("abstinence");

  return {
    id: createLocalId("abstinence"),
    eventType: "abstinence",
    abstinenceMode: eventInput.abstinenceMode,
    countMode: "up",
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    bestRecordDayCount: normalizeNonNegativeInteger(eventInput.bestRecordDayCount),
    resetCount: normalizeNonNegativeInteger(eventInput.resetCount),
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedPromiseEvent(eventInput: SavePromiseEventInput): SavedPromiseEvent {
  const textDefaults = getEventTextDefaults("promise");

  return {
    id: createLocalId("promise"),
    eventType: "promise",
    countMode: "down",
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    promiseDetails: normalizePromiseDetails(eventInput.promiseDetails),
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedSimpleEvent(eventInput: SaveSimpleEventInput): SavedSimpleEvent {
  const textDefaults = getEventTextDefaults(eventInput.eventType);

  return {
    id: createLocalId(eventInput.eventType),
    eventType: eventInput.eventType,
    countMode: normalizeCountMode(eventInput.countMode, getDefaultCountMode(eventInput.eventType)),
    title: normalizeCardText(eventInput.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(eventInput.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: { ...eventInput.selectedDate },
    selectedTime: { ...eventInput.selectedTime },
    textOffsetY: CARD_TEXT_OFFSET_Y_DEFAULT,
    backgroundDimOpacity: CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
    createdAt: Date.now(),
  };
}

export function createSavedEvent(eventInput: SaveEventInput): SavedEvent {
  switch (eventInput.eventType) {
    case "custom":
      return createSavedCustomEvent(eventInput);
    case "daily":
      return createSavedDailyEvent(eventInput);
    case "exam":
      return createSavedExamEvent(eventInput);
    case "pet":
      return createSavedPetEvent(eventInput);
    case "fandom":
      return createSavedFandomEvent(eventInput);
    case "abstinence":
      return createSavedAbstinenceEvent(eventInput);
    case "promise":
      return createSavedPromiseEvent(eventInput);
    case "travel":
    case "military":
    case "solo":
    case "performance":
    case "sports":
    case "friendship":
    case "birthday":
    case "death":
    case "yearLeft":
    case "goal":
    case "hobby":
    case "diet":
    case "payday":
    case "cardPayment":
    case "graduation":
    case "vacation":
      return createSavedSimpleEvent(eventInput);
    default:
      return createSavedLoveEvent(eventInput);
  }
}

export function createImportedLoveEvent(eventInput: ImportedLoveEventInput): SavedLoveEvent {
  return {
    ...createSavedLoveEvent(eventInput),
    textOffsetY: normalizeCardTextOffsetY(eventInput.textOffsetY),
    backgroundDimOpacity: normalizeCardBackgroundDimOpacity(eventInput.backgroundDimOpacity),
  };
}

export function createImportedEvent(eventInput: ImportedLoveEventInput): SavedEvent {
  const savedEvent =
    eventInput.eventType === "exam"
      ? createSavedExamEvent(eventInput)
      : eventInput.eventType === "custom"
        ? createSavedCustomEvent(eventInput)
        : eventInput.eventType === "daily" && isValidTimeParts(eventInput.sleepTime)
          ? createSavedDailyEvent({
              ...eventInput,
              sleepTime: eventInput.sleepTime,
              sleepDayOffset: normalizeDailySleepDayOffset(eventInput.sleepDayOffset),
            })
          : eventInput.eventType === "pet"
            ? createSavedPetEvent(eventInput)
            : eventInput.eventType === "fandom"
              ? createSavedFandomEvent({
                  ...eventInput,
                  fandomMode: normalizeFandomMode(eventInput.fandomMode),
                  countMode: normalizeCountMode(eventInput.countMode, getDefaultCountMode(eventInput.eventType)),
                })
              : eventInput.eventType === "abstinence"
                ? createSavedAbstinenceEvent({
                    ...eventInput,
                    abstinenceMode: normalizeAbstinenceMode(eventInput.abstinenceMode),
                    bestRecordDayCount: normalizeNonNegativeInteger(eventInput.bestRecordDayCount),
                    resetCount: normalizeNonNegativeInteger(eventInput.resetCount),
                  })
                : eventInput.eventType === "promise"
                  ? createSavedPromiseEvent(eventInput)
                  : isSimpleEventCategoryId(eventInput.eventType)
                    ? createSavedSimpleEvent({
                        ...eventInput,
                        eventType: eventInput.eventType,
                        countMode: normalizeCountMode(eventInput.countMode, getDefaultCountMode(eventInput.eventType)),
                      })
                    : createSavedLoveEvent(eventInput);

  return {
    ...savedEvent,
    textOffsetY: normalizeCardTextOffsetY(eventInput.textOffsetY),
    backgroundDimOpacity: normalizeCardBackgroundDimOpacity(eventInput.backgroundDimOpacity),
  };
}

function parseSavedEvent(value: unknown): SavedEvent | null {
  if (
    !isRecord(value) ||
    (value.eventType !== "love" &&
      value.eventType !== "custom" &&
      value.eventType !== "daily" &&
      value.eventType !== "exam" &&
      value.eventType !== "pet" &&
      value.eventType !== "fandom" &&
      value.eventType !== "abstinence" &&
      value.eventType !== "promise" &&
      !isSimpleEventCategoryId(value.eventType))
  ) {
    return null;
  }

  if (!isValidDateParts(value.selectedDate) || !isValidTimeParts(value.selectedTime)) {
    return null;
  }

  const createdAt = typeof value.createdAt === "number" && Number.isFinite(value.createdAt) ? value.createdAt : Date.now();
  const eventType = value.eventType;
  const textDefaults = getEventTextDefaults(eventType);
  const fallbackId = createLocalId(eventType);
  const countMode = normalizeCountMode(value.countMode, getDefaultCountMode(eventType));
  const parsedBaseEvent = {
    id: normalizeStoredText(value.id, fallbackId, 64),
    eventType,
    countMode,
    title: normalizeStoredText(value.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeStoredText(value.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    selectedDate: value.selectedDate,
    selectedTime: value.selectedTime,
    backgroundPhoto: normalizeCardBackgroundPhoto(value.backgroundPhoto),
    textOffsetY: normalizeCardTextOffsetY(value.textOffsetY),
    backgroundDimOpacity: normalizeCardBackgroundDimOpacity(value.backgroundDimOpacity),
    createdAt,
  };

  if (eventType === "promise") {
    return {
      ...parsedBaseEvent,
      eventType,
      promiseDetails: normalizePromiseDetails(value.promiseDetails),
    };
  }

  if (eventType === "daily") {
    return {
      ...parsedBaseEvent,
      eventType,
      title: parsedBaseEvent.title === "남은하루" ? DAILY_CARD_DEFAULT_TITLE : parsedBaseEvent.title,
      sleepTime: isValidTimeParts(value.sleepTime) ? value.sleepTime : { hour: 23, minute: 0, second: 0 },
      sleepDayOffset: normalizeDailySleepDayOffset(value.sleepDayOffset),
    };
  }

  if (eventType === "exam") {
    return {
      ...parsedBaseEvent,
      eventType,
      focusDurationMs: normalizeNonNegativeInteger(value.focusDurationMs),
    };
  }

  if (eventType === "fandom") {
    return {
      ...parsedBaseEvent,
      eventType,
      fandomMode: normalizeFandomMode(value.fandomMode),
    };
  }

  if (eventType === "abstinence") {
    return {
      ...parsedBaseEvent,
      eventType,
      abstinenceMode: normalizeAbstinenceMode(value.abstinenceMode),
      bestRecordDayCount: normalizeNonNegativeInteger(value.bestRecordDayCount),
      resetCount: normalizeNonNegativeInteger(value.resetCount),
    };
  }

  if (isSimpleEventCategoryId(eventType)) {
    return {
      ...parsedBaseEvent,
      eventType,
    };
  }

  return {
    ...parsedBaseEvent,
    eventType,
  };
}

export function loadSavedLoveEvents() {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const storedValue = window.localStorage.getItem(SAVED_LOVE_EVENTS_STORAGE_KEY);

    if (!storedValue) {
      return [];
    }

    const parsedValue = JSON.parse(storedValue) as unknown;

    if (!isRecord(parsedValue) || parsedValue.version !== SAVED_LOVE_EVENTS_STORAGE_VERSION) {
      return [];
    }

    const { loveEvents } = parsedValue;

    if (!Array.isArray(loveEvents)) {
      return [];
    }

    return loveEvents.map(parseSavedEvent).filter((event): event is SavedEvent => Boolean(event));
  } catch {
    return [];
  }
}

export function saveSavedLoveEvents(loveEvents: SavedEvent[]) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const loveEventsWithoutPhotos = loveEvents.map((event) => {
      const { backgroundPhoto, ...eventWithoutPhoto } = event;

      void backgroundPhoto;

      return eventWithoutPhoto;
    });
    const storageValue: SavedLoveEventsStorage = {
      version: SAVED_LOVE_EVENTS_STORAGE_VERSION,
      loveEvents: loveEventsWithoutPhotos,
    };

    window.localStorage.setItem(SAVED_LOVE_EVENTS_STORAGE_KEY, JSON.stringify(storageValue));
  } catch {
    // Saving is best-effort in the prototype. The in-memory card still remains usable.
  }
}
