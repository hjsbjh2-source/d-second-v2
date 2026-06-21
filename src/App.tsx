import { App as CapacitorApp } from "@capacitor/app";
import { Camera, MediaTypeSelection, type MediaResult } from "@capacitor/camera";
import { Capacitor, registerPlugin, type PermissionState } from "@capacitor/core";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefCallback,
  type RefObject,
  type TouchEvent as ReactTouchEvent,
} from "react";

import {
  ABSTINENCE_CARD_DEFAULT_MESSAGE,
  ABSTINENCE_CARD_DEFAULT_TITLE,
  BACKGROUND_PHOTO_MAX_ZOOM,
  BACKGROUND_PHOTO_MIN_ZOOM,
  CARD_BACKGROUND_DIM_OPACITY_MAX,
  CARD_BACKGROUND_DIM_OPACITY_MIN,
  CARD_TEXT_OFFSET_Y_DEFAULT,
  CARD_TEXT_OFFSET_Y_MAX,
  CARD_TEXT_OFFSET_Y_MIN,
  CUSTOM_CARD_DEFAULT_MESSAGE,
  CUSTOM_CARD_DEFAULT_TITLE,
  DAILY_CARD_DEFAULT_MESSAGE,
  DAILY_CARD_DEFAULT_TITLE,
  EXAM_CARD_DEFAULT_MESSAGE,
  EXAM_CARD_DEFAULT_TITLE,
  FANDOM_CARD_DEFAULT_MESSAGE,
  FANDOM_CARD_DEFAULT_TITLE,
  FANDOM_COMEBACK_DEFAULT_MESSAGE,
  FANDOM_COMEBACK_DEFAULT_TITLE,
  FANDOM_DEBUT_DEFAULT_MESSAGE,
  FANDOM_FAN_SINCE_DEFAULT_MESSAGE,
  PET_CARD_DEFAULT_MESSAGE,
  PET_CARD_DEFAULT_TITLE,
  PROMISE_CARD_DEFAULT_MESSAGE,
  PROMISE_CARD_DEFAULT_TITLE,
  PROMISE_COUNTDOWN_ACTIVE_SUFFIX,
  PROMISE_COUNTDOWN_COMPLETE_MESSAGE,
  PROMISE_COUNTDOWN_COMPLETE_SUFFIX,
  SECOND_CARD_DEFAULT_MESSAGE,
  SECOND_CARD_DEFAULT_TITLE,
  SECOND_CARD_MESSAGE_MAX_LENGTH,
  SECOND_CARD_TEXT_MAX_LINES,
  SECOND_CARD_TICK_MS,
  SECOND_CARD_TITLE_MAX_LENGTH,
} from "./constants";
import {
  CATEGORY_MORE_SLOTS,
  CATEGORY_PRIMARY_SLOTS,
  CATEGORY_SLOTS,
  getCategoryDefinition,
  getCategorySlotId,
  type CategoryDefinition,
  type CategorySlotId,
} from "./categories/registry";
import { getFeatureDefinitions, type FeatureDefinition, type FeatureId } from "./features/registry";
import {
  createDefaultBackgroundCrop,
  invertCardBackgroundDimOpacity,
  normalizeBackgroundCrop,
  normalizeCardBackgroundDimOpacity,
  normalizeCardTextOffsetY,
} from "./lib/cardPresentation";
import { limitCardText, normalizeCardText } from "./lib/cardText";
import { clampNumber } from "./lib/common";
import {
  areSameDateParts,
  buildCalendarDays,
  buildLocalDateTime,
  clampDatePartsToMin,
  clampIndex,
  formatDateDisplay,
  formatDateKey,
  formatElapsedSeconds,
  formatLoveDayCount,
  formatPromiseDayCount,
  formatTimeDisplay,
  getDaysInMonth,
  getDefaultTimeParts,
  getLoveSecondMetrics,
  getPromiseSecondMetrics,
  getTodayParts,
  isDateBefore,
  isFutureDateTime,
  normalizeDateParts,
  shiftMonth,
} from "./lib/dateTime";
import { getLoveMilestoneGroups, type LoveMilestoneItem } from "./lib/loveMilestones";
import { copyTextToClipboard, createLoveCardShareCode, parseLoveCardShareCode } from "./lib/shareCode";
import {
  getHistoryPage,
  getHistorySelectedEventId,
  getInitialNavigationState,
  getNavigationStateFromHistoryState,
  pushHistoryPage,
  replaceHistoryPage,
  saveNavigationSessionState,
} from "./navigation/navigationState";
import { loadLoveEventBackgroundPhotos, saveLoveEventBackgroundPhotos } from "./storage/loveEventPhotoStorage";
import { createImportedEvent, createSavedEvent, loadSavedLoveEvents, saveSavedLoveEvents } from "./storage/loveEventsStorage";
import { loadActiveStatusBarEventId, saveActiveStatusBarEventId } from "./storage/statusBarCardStorage";
import type {
  AddActionModalAnchor,
  AddActionModalMode,
  AbstinenceEventMode,
  AppPage,
  BackgroundPhotoCrop,
  CardBackgroundPhoto,
  DailySleepDayOffset,
  DateParts,
  DatePickerPanel,
  DSecondNavigationState,
  EventCategoryId,
  FandomEventMode,
  LoveCardPresentationInput,
  PinchGestureState,
  PromiseDetailFields,
  SavedAbstinenceEvent,
  SavedEvent,
  SavedEventCountMode,
  SavedExamEvent,
  SavedLoveEvent,
  SavedPromiseEvent,
  SaveEventInput,
  SaveLoveEventInput,
  SimpleEventCategoryId,
  TimeParts,
  TouchPoint,
} from "./types";

const DATE_PICKER_YEARS = Array.from({ length: 201 }, (_, index) => 1900 + index);
const DATE_PICKER_MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const DATE_WHEEL_OPTION_HEIGHT = 34;
const DATE_WHEEL_SCROLL_DEBOUNCE_MS = 90;
const EDIT_CARD_TEXTAREA_MIN_HEIGHT = 44;
const EDIT_CARD_TEXTAREA_MAX_HEIGHT = 62;
const SECOND_CARD_TITLE_HINT = "터치해서 수정해보세요 ex) 민정이와 함께한지";
const CUSTOM_CARD_TITLE_HINT = "터치해서 수정해보세요";
const SECOND_CARD_SAVE_LABEL = "저장하기";
const EXAM_CARD_TITLE_HINT = "터치해서 수정해보세요";
const PET_CARD_TITLE_HINT = "터치해서 수정해보세요 ex) 초코와 함께한지";
const FANDOM_DEBUT_TITLE_HINT = "터치해서 수정해보세요";
const FANDOM_COMEBACK_TITLE_HINT = "터치해서 수정해보세요 ex) 오빠들 앨범 발매";
const FANDOM_FAN_SINCE_TITLE_HINT = "터치해서 수정해보세요 ex) 에스파를 좋아한지";
const ABSTINENCE_CARD_TITLE_HINT = "터치해서 수정해보세요 ex) 금연한지";
const PROMISE_CARD_TITLE_HINT = "터치해서 수정해보세요 ex) 늦는사람 벌금 만원!";
const FOCUS_TIMER_TICK_MS = 1000;
const POMODORO_DEFAULT_FOCUS_MINUTES = 25;
const POMODORO_DEFAULT_BREAK_MINUTES = 5;
const POMODORO_MIN_MINUTES = 1;
const POMODORO_MAX_MINUTES = 180;
const SIMPLE_CATEGORY_ENTRY_CONFIGS: Record<
  SimpleEventCategoryId,
  {
    countMode: SavedEventCountMode;
    datePrompt: string;
    defaultMessage: string;
    defaultTitle: string;
    messagePrompt: string;
    titlePrompt: string;
  }
> = {
  travel: {
    countMode: "down",
    titlePrompt: "어디로 떠나나요?",
    datePrompt: "언제 떠나나요?",
    messagePrompt: "한줄메모",
    defaultTitle: "여행까지",
    defaultMessage: "떠날 시간이 가까워져요.",
  },
  military: {
    countMode: "down",
    titlePrompt: "전역 문구를 적어주세요.",
    datePrompt: "전역일이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "전역까지",
    defaultMessage: "끝까지 무사히.",
  },
  solo: {
    countMode: "up",
    titlePrompt: "어떤 솔로의 시간인가요?",
    datePrompt: "언제부터였나요?",
    messagePrompt: "한줄메모",
    defaultTitle: "솔로가 된 지",
    defaultMessage: "혼자의 시간도 나답게.",
  },
  performance: {
    countMode: "down",
    titlePrompt: "어떤 공연인가요?",
    datePrompt: "공연이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "공연까지",
    defaultMessage: "그 순간을 기다리는 중.",
  },
  sports: {
    countMode: "down",
    titlePrompt: "어떤 경기인가요?",
    datePrompt: "경기가 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "경기까지",
    defaultMessage: "끝까지 응원하는 중.",
  },
  friendship: {
    countMode: "up",
    titlePrompt: "누구와의 우정인가요?",
    datePrompt: "기억할 시간이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "우정이 시작된 지",
    defaultMessage: "오래 곁에 남은 시간.",
  },
  birthday: {
    countMode: "down",
    titlePrompt: "누구의 생일인가요?",
    datePrompt: "생일이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "생일까지",
    defaultMessage: "태어나줘서 고마운 날.",
  },
  death: {
    countMode: "up",
    titlePrompt: "기억할 이름을 적어주세요.",
    datePrompt: "기억할 시간이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "떠난 지",
    defaultMessage: "기억은 조용히 남아.",
  },
  yearLeft: {
    countMode: "down",
    titlePrompt: "올해의 이름을 적어주세요.",
    datePrompt: "마지막 시간이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "올해가 끝나기까지",
    defaultMessage: "남은 시간을 선명하게.",
  },
  goal: {
    countMode: "down",
    titlePrompt: "어떤 목표인가요?",
    datePrompt: "목표 시간이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "목표까지",
    defaultMessage: "조금씩 가까워지는 중.",
  },
  hobby: {
    countMode: "up",
    titlePrompt: "어떤 취미인가요?",
    datePrompt: "언제부터 시작했나요?",
    messagePrompt: "한줄메모",
    defaultTitle: "취미를 시작한 지",
    defaultMessage: "좋아하는 마음이 쌓이는 중.",
  },
  diet: {
    countMode: "up",
    titlePrompt: "다이어트 이름을 적어주세요.",
    datePrompt: "언제 시작했나요?",
    messagePrompt: "한줄메모",
    defaultTitle: "다이어트 시작한 지",
    defaultMessage: "오늘도 나를 지키는 중.",
  },
  payday: {
    countMode: "down",
    titlePrompt: "월급 문구를 적어주세요.",
    datePrompt: "월급일이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "월급까지",
    defaultMessage: "기다림도 시간이다.",
  },
  cardPayment: {
    countMode: "down",
    titlePrompt: "카드 문구를 적어주세요.",
    datePrompt: "결제일이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "카드결제일까지",
    defaultMessage: "잊지 않게 기억하는 중.",
  },
  graduation: {
    countMode: "down",
    titlePrompt: "졸업 문구를 적어주세요.",
    datePrompt: "졸업이 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "졸업까지",
    defaultMessage: "끝이 보이는 중.",
  },
  vacation: {
    countMode: "down",
    titlePrompt: "휴가 문구를 적어주세요.",
    datePrompt: "휴가가 언제인가요?",
    messagePrompt: "한줄메모",
    defaultTitle: "휴가까지",
    defaultMessage: "숨 돌릴 날을 기다리는 중.",
  },
};

function isSimpleEntryCategoryId(categoryId: EventCategoryId): categoryId is SimpleEventCategoryId {
  return Object.prototype.hasOwnProperty.call(SIMPLE_CATEGORY_ENTRY_CONFIGS, categoryId);
}

const FANDOM_DEBUT_DIRECT_ID = "custom";
const FANDOM_DEBUT_PRESETS: Array<{
  id: string;
  label: string;
  title: string;
  selectedDate: DateParts;
  selectedTime: TimeParts;
}> = [
  {
    id: "aespa",
    label: "에스파",
    title: "에스파 데뷔한지",
    selectedDate: { year: 2020, month: 11, day: 17 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "bigbang",
    label: "빅뱅",
    title: "빅뱅 데뷔한지",
    selectedDate: { year: 2006, month: 8, day: 19 },
    selectedTime: { hour: 0, minute: 0, second: 0 },
  },
  {
    id: "boynextdoor",
    label: "BOYNEXTDOOR",
    title: "BOYNEXTDOOR 데뷔한지",
    selectedDate: { year: 2023, month: 5, day: 30 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "txt",
    label: "투바투",
    title: "투바투 데뷔한지",
    selectedDate: { year: 2019, month: 3, day: 4 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "day6",
    label: "데이식스",
    title: "데이식스 데뷔한지",
    selectedDate: { year: 2015, month: 9, day: 7 },
    selectedTime: { hour: 0, minute: 0, second: 0 },
  },
  {
    id: "ive",
    label: "아이브",
    title: "아이브 데뷔한지",
    selectedDate: { year: 2021, month: 12, day: 1 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "nmixx",
    label: "엔믹스",
    title: "엔믹스 데뷔한지",
    selectedDate: { year: 2022, month: 2, day: 22 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "nct-wish",
    label: "nct wish",
    title: "nct wish 데뷔한지",
    selectedDate: { year: 2024, month: 2, day: 28 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "stray-kids",
    label: "스트레이키즈",
    title: "스트레이키즈 데뷔한지",
    selectedDate: { year: 2018, month: 3, day: 25 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "zerobaseone",
    label: "제로베이스원",
    title: "제로베이스원 데뷔한지",
    selectedDate: { year: 2023, month: 7, day: 10 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
  {
    id: "tws",
    label: "TWS",
    title: "TWS 데뷔한지",
    selectedDate: { year: 2024, month: 1, day: 22 },
    selectedTime: { hour: 18, minute: 0, second: 0 },
  },
];
const PROMISE_DETAIL_FIELDS: Array<{
  id: keyof PromiseDetailFields;
  label: string;
  maxLength: number;
  placeholder: string;
  rows: number;
}> = [
  {
    id: "when",
    label: "언제",
    maxLength: 80,
    placeholder: "예: 퇴근 후 7시쯤",
    rows: 1,
  },
  {
    id: "where",
    label: "어디서",
    maxLength: 80,
    placeholder: "예: 홍대입구 2번 출구",
    rows: 1,
  },
  {
    id: "withWhom",
    label: "누구와",
    maxLength: 80,
    placeholder: "예: 민정이",
    rows: 1,
  },
  {
    id: "memo",
    label: "기타메모",
    maxLength: 160,
    placeholder: "예: 늦는 사람 벌금 만원!",
    rows: 3,
  },
];
const SAVE_OVERLAY_MESSAGE = "함께하는 모든 1초가\n소중한 기억이 되길";
const SAVE_OVERLAY_DURATION_MS = 4000;
const SAVE_OVERLAY_HOME_SWAP_DELAY_MS = 700;
const BACKGROUND_PHOTO_MAX_EDGE = 1600;
const BACKGROUND_PHOTO_JPEG_QUALITY = 0.9;
const THUMB_ONLY_SLIDER_KEY_STEP_MULTIPLIER = 10;
const CARD_CAPTURE_WIDTH = 1440;
const CARD_CAPTURE_HEIGHT = 1800;
const CARD_CAPTURE_SCALE = CARD_CAPTURE_WIDTH / 360;
const CARD_VIDEO_WIDTH = 1080;
const CARD_VIDEO_HEIGHT = 1350;
const CARD_VIDEO_DURATION_MS = 10_000;
const CARD_VIDEO_FRAME_RATE = 30;
const VIDEO_CAPTURE_PROGRESS_MAX = 97;
const VIDEO_CAPTURE_PROGRESS_ESTIMATED_MS = CARD_VIDEO_DURATION_MS + 1800;
const TIME_PICKER_HOURS = Array.from({ length: 24 }, (_, index) => index);
const DAILY_SLEEP_PICKER_HOURS = Array.from({ length: 35 }, (_, index) => index);
const TIME_PICKER_MINUTES = Array.from({ length: 60 }, (_, index) => index);
const TIME_PICKER_SECONDS = Array.from({ length: 60 }, (_, index) => index);
const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
const DAILY_DEFAULT_WAKE_TIME: TimeParts = { hour: 7, minute: 0, second: 0 };
const DAILY_DEFAULT_SLEEP_TIME: TimeParts = { hour: 23, minute: 0, second: 0 };
const DAILY_DEFAULT_SLEEP_DAY_OFFSET: DailySleepDayOffset = 0;

type GallerySaverPlugin = {
  saveImage: (options: { base64Data: string; fileName: string }) => Promise<{ uri?: string }>;
  saveVideo: (options: {
    title: string;
    message: string;
    countMode?: "up" | "down" | "hold";
    secondsCaption?: string;
    secondsSuffix?: string;
    startTimeMs: number;
    elapsedBaseMs: number;
    dayCount?: number;
    dayLabel?: string;
    selectedYear: number;
    selectedMonth: number;
    selectedDay: number;
    textOffsetY: number;
    backgroundDimOpacity: number;
    photoDataUrl?: string;
    photoZoom?: number;
    photoX?: number;
    photoY?: number;
    fileName: string;
    width: number;
    height: number;
    durationMs: number;
    frameRate: number;
  }) => Promise<{ uri?: string }>;
};

type StatusBarCardPermissionStatus = {
  notifications: PermissionState;
};

type StatusBarCardActiveState = {
  active: boolean;
  eventId?: string;
};

type StatusBarCardPlugin = {
  checkPermissions: () => Promise<StatusBarCardPermissionStatus>;
  consumeOpenEvent: () => Promise<{ eventId?: string }>;
  getActive: () => Promise<StatusBarCardActiveState>;
  requestPermissions: () => Promise<StatusBarCardPermissionStatus>;
  show: (options: {
    eventId: string;
    eventType: SavedEvent["eventType"];
    countMode: SavedEventCountMode;
    title: string;
    selectedYear: number;
    selectedMonth: number;
    selectedDay: number;
    preventDismiss: boolean;
  }) => Promise<StatusBarCardActiveState>;
  clear: (options?: { eventId?: string }) => Promise<StatusBarCardActiveState>;
};

type EventDetailsUpdateInput = SaveLoveEventInput & {
  sleepDayOffset?: DailySleepDayOffset;
  sleepTime?: TimeParts;
};

const GallerySaver = registerPlugin<GallerySaverPlugin>("GallerySaver");
const StatusBarCard = registerPlugin<StatusBarCardPlugin>("StatusBarCard");

function lockHorizontalScroll() {
  if (typeof window === "undefined") {
    return;
  }

  document.documentElement.scrollLeft = 0;
  document.body.scrollLeft = 0;
  document.scrollingElement?.scrollTo({ left: 0, top: window.scrollY });

  document.querySelectorAll<HTMLElement>(".app-viewport, .app-page").forEach((element) => {
    element.scrollLeft = 0;
  });

  if (window.scrollX !== 0) {
    window.scrollTo(0, window.scrollY);
  }
}

function getStepPrecision(step: number) {
  const stepText = String(step);

  if (stepText.includes("e-")) {
    return Number(stepText.split("e-")[1]) || 0;
  }

  return stepText.includes(".") ? stepText.split(".")[1].length : 0;
}

function normalizeSteppedValue(value: number, minValue: number, maxValue: number, step: number) {
  const safeStep = step > 0 ? step : 1;
  const steppedValue = minValue + Math.round((value - minValue) / safeStep) * safeStep;

  return Number(clampNumber(steppedValue, minValue, maxValue).toFixed(getStepPrecision(safeStep)));
}

function limitTextAreaValue(textArea: HTMLTextAreaElement, maxLength: number) {
  const limitedValue = limitCardText(textArea.value, maxLength);

  if (textArea.value !== limitedValue) {
    textArea.value = limitedValue;
  }
}

function resizeEditTextArea(textArea: HTMLTextAreaElement) {
  textArea.style.height = `${EDIT_CARD_TEXTAREA_MIN_HEIGHT}px`;
  textArea.style.height = `${clampNumber(
    textArea.scrollHeight,
    EDIT_CARD_TEXTAREA_MIN_HEIGHT,
    EDIT_CARD_TEXTAREA_MAX_HEIGHT,
  )}px`;
}

function limitAndResizeEditTextAreaValue(textArea: HTMLTextAreaElement, maxLength: number) {
  const limitedValue = limitCardText(textArea.value, maxLength);

  if (textArea.value !== limitedValue) {
    textArea.value = limitedValue;
  }

  resizeEditTextArea(textArea);

  return textArea.value;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const fileReader = new FileReader();

    fileReader.addEventListener("load", () => {
      if (typeof fileReader.result === "string") {
        resolve(fileReader.result);
        return;
      }

      reject(new Error("Image file could not be read."));
    });
    fileReader.addEventListener("error", () => reject(fileReader.error ?? new Error("Image file could not be read.")));
    fileReader.readAsDataURL(file);
  });
}

function loadDataUrlImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();

    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", () => reject(new Error("Image could not be loaded.")));
    image.src = dataUrl;
  });
}

function normalizeImageDataUrl(imageData: string) {
  if (imageData.startsWith("data:")) {
    return imageData;
  }

  return `data:image/jpeg;base64,${imageData}`;
}

async function createLocalBackgroundPhotoFromDataUrl(imageData: string): Promise<CardBackgroundPhoto> {
  const rawDataUrl = normalizeImageDataUrl(imageData);
  const image = await loadDataUrlImage(rawDataUrl);
  const imageMaxEdge = Math.max(image.naturalWidth, image.naturalHeight);

  if (imageMaxEdge <= BACKGROUND_PHOTO_MAX_EDGE) {
    return {
      sourceType: "local-data-url",
      dataUrl: rawDataUrl,
      crop: createDefaultBackgroundCrop(),
    };
  }

  const resizeRatio = BACKGROUND_PHOTO_MAX_EDGE / imageMaxEdge;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * resizeRatio);
  canvas.height = Math.round(image.naturalHeight * resizeRatio);
  const context = canvas.getContext("2d");

  if (!context) {
    return {
      sourceType: "local-data-url",
      dataUrl: rawDataUrl,
      crop: createDefaultBackgroundCrop(),
    };
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return {
    sourceType: "local-data-url",
    dataUrl: canvas.toDataURL("image/jpeg", BACKGROUND_PHOTO_JPEG_QUALITY),
    crop: createDefaultBackgroundCrop(),
  };
}

async function createLocalBackgroundPhoto(file: File): Promise<CardBackgroundPhoto> {
  const rawDataUrl = await readFileAsDataUrl(file);

  return createLocalBackgroundPhotoFromDataUrl(rawDataUrl);
}

async function createLocalBackgroundPhotoFromMediaResult(mediaResult: MediaResult): Promise<CardBackgroundPhoto> {
  if (mediaResult.webPath) {
    try {
      const response = await fetch(mediaResult.webPath);
      const imageBlob = await response.blob();
      const imageFile = new File([imageBlob], "d-second-background", {
        type: imageBlob.type || "image/jpeg",
      });

      return createLocalBackgroundPhoto(imageFile);
    } catch {
      // Native thumbnails are preview-oriented, so only use them when the original path cannot be read.
    }
  }

  if (mediaResult.thumbnail) {
    return createLocalBackgroundPhotoFromDataUrl(mediaResult.thumbnail);
  }

  throw new Error("Selected image could not be loaded.");
}

async function pickNativeBackgroundPhoto(): Promise<CardBackgroundPhoto | null> {
  const galleryResult = await Camera.chooseFromGallery({
    mediaType: MediaTypeSelection.Photo,
    allowMultipleSelection: false,
    limit: 1,
    quality: 90,
    targetWidth: BACKGROUND_PHOTO_MAX_EDGE,
    targetHeight: BACKGROUND_PHOTO_MAX_EDGE,
    correctOrientation: true,
  });
  const selectedPhoto = galleryResult.results[0];

  return selectedPhoto ? createLocalBackgroundPhotoFromMediaResult(selectedPhoto) : null;
}

function drawRoundedRect(context: CanvasRenderingContext2D, width: number, height: number, radius: number) {
  context.beginPath();
  context.moveTo(radius, 0);
  context.lineTo(width - radius, 0);
  context.quadraticCurveTo(width, 0, width, radius);
  context.lineTo(width, height - radius);
  context.quadraticCurveTo(width, height, width - radius, height);
  context.lineTo(radius, height);
  context.quadraticCurveTo(0, height, 0, height - radius);
  context.lineTo(0, radius);
  context.quadraticCurveTo(0, 0, radius, 0);
  context.closePath();
}

function getWrappedCanvasLines(
  context: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  maxLines: number,
) {
  const normalizedParagraphs = value.replace(/\r\n?/g, "\n").split("\n");
  const lines: string[] = [];

  normalizedParagraphs.some((paragraph) => {
    const characters = Array.from(paragraph || " ");
    let currentLine = "";

    characters.forEach((character) => {
      const nextLine = `${currentLine}${character}`;

      if (currentLine && context.measureText(nextLine).width > maxWidth) {
        lines.push(currentLine);
        currentLine = character;
        return;
      }

      currentLine = nextLine;
    });

    lines.push(currentLine);

    return lines.length >= maxLines;
  });

  return lines.slice(0, maxLines);
}

function drawCenteredCanvasLines(
  context: CanvasRenderingContext2D,
  lines: string[],
  centerX: number,
  startY: number,
  lineHeight: number,
) {
  lines.forEach((line, index) => {
    context.fillText(line, centerX, startY + index * lineHeight);
  });
}

function drawCenteredCanvasSeconds(
  context: CanvasRenderingContext2D,
  secondsParts: ReturnType<typeof getSecondCardSecondsParts>,
  centerX: number,
  topY: number,
  fontSize: number,
) {
  const decimalFontSize = fontSize * 0.75;
  const previousAlign = context.textAlign;
  const previousBaseline = context.textBaseline;

  context.textAlign = "left";
  context.textBaseline = "top";
  context.font = `700 ${fontSize}px NanumSquare, sans-serif`;
  const integerWidth = context.measureText(secondsParts.integerText).width;
  const suffixWidth = context.measureText(secondsParts.suffixText).width;
  context.font = `700 ${decimalFontSize}px NanumSquare, sans-serif`;
  const decimalWidth = secondsParts.decimalText ? context.measureText(secondsParts.decimalText).width : 0;
  let nextX = centerX - (integerWidth + decimalWidth + suffixWidth) / 2;

  context.font = `700 ${fontSize}px NanumSquare, sans-serif`;
  context.fillText(secondsParts.integerText, nextX, topY);
  nextX += integerWidth;

  if (secondsParts.decimalText) {
    context.font = `700 ${decimalFontSize}px NanumSquare, sans-serif`;
    context.fillText(secondsParts.decimalText, nextX, topY + fontSize * 0.4);
    nextX += decimalWidth;
  }

  context.font = `700 ${fontSize}px NanumSquare, sans-serif`;
  context.fillText(secondsParts.suffixText, nextX, topY);
  context.textAlign = previousAlign;
  context.textBaseline = previousBaseline;
}

async function createLoveCardCaptureDataUrl(event: SavedEvent) {
  await document.fonts?.ready;

  const canvas = document.createElement("canvas");
  canvas.width = CARD_CAPTURE_WIDTH;
  canvas.height = CARD_CAPTURE_HEIGHT;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Capture canvas could not be created.");
  }

  context.save();
  drawRoundedRect(context, CARD_CAPTURE_WIDTH, CARD_CAPTURE_HEIGHT, 32);
  context.clip();

  context.fillStyle = "#121212";
  context.fillRect(0, 0, CARD_CAPTURE_WIDTH, CARD_CAPTURE_HEIGHT);

  if (event.backgroundPhoto) {
    const image = await loadDataUrlImage(event.backgroundPhoto.dataUrl);
    const layout = getBackgroundPhotoLayout(
      { width: CARD_CAPTURE_WIDTH, height: CARD_CAPTURE_HEIGHT },
      { width: image.naturalWidth, height: image.naturalHeight },
      event.backgroundPhoto.crop,
    );

    context.drawImage(
      image,
      (CARD_CAPTURE_WIDTH - layout.width) / 2 + layout.offsetX,
      (CARD_CAPTURE_HEIGHT - layout.height) / 2 + layout.offsetY,
      layout.width,
      layout.height,
    );
    context.globalAlpha = event.backgroundDimOpacity;
    context.fillStyle = "#121212";
    context.fillRect(0, 0, CARD_CAPTURE_WIDTH, CARD_CAPTURE_HEIGHT);
    context.globalAlpha = 1;
  }

  const cardDisplay = getSecondCardDisplayForEvent(event, new Date());
  const centerX = CARD_CAPTURE_WIDTH / 2;
  const contentMaxWidth = CARD_CAPTURE_WIDTH - 128;
  const titleFontSize = 52;
  const titleLineHeight = 60;
  const secondsFontSize = 136;
  const secondsLineHeight = 146;
  const dayFontSize = 52;
  const dayLineHeight = 62;
  const messageFontSize = 49;
  const messageLineHeight = 66;
  const titleToSeconds = 48;
  const secondsToDay = 32;
  const dayToMessage = 40;

  context.fillStyle = "#FAFAFA";
  context.textAlign = "center";
  context.textBaseline = "top";

  context.font = `300 ${titleFontSize}px NanumSquareLight, NanumSquare, sans-serif`;
  const titleLines = getWrappedCanvasLines(context, event.title, contentMaxWidth, SECOND_CARD_TEXT_MAX_LINES);

  context.font = `300 ${messageFontSize}px NanumSquareLight, NanumSquare, sans-serif`;
  const messageLines = getWrappedCanvasLines(context, event.message, contentMaxWidth, SECOND_CARD_TEXT_MAX_LINES);
  const secondsParts = getSecondCardSecondsParts(cardDisplay);
  const secondsCaptionHeight = secondsParts.caption ? titleLineHeight : 0;
  const totalTextHeight =
    titleLines.length * titleLineHeight +
    titleToSeconds +
    secondsLineHeight +
    secondsCaptionHeight +
    secondsToDay +
    dayLineHeight +
    dayToMessage +
    messageLines.length * messageLineHeight;
  let nextY = (CARD_CAPTURE_HEIGHT - totalTextHeight) / 2 + event.textOffsetY * CARD_CAPTURE_SCALE;

  context.font = `300 ${titleFontSize}px NanumSquareLight, NanumSquare, sans-serif`;
  drawCenteredCanvasLines(context, titleLines, centerX, nextY, titleLineHeight);
  nextY += titleLines.length * titleLineHeight + titleToSeconds;

  context.font = `700 ${secondsFontSize}px NanumSquare, sans-serif`;
  drawCenteredCanvasSeconds(context, secondsParts, centerX, nextY, secondsFontSize);
  nextY += secondsLineHeight;

  if (secondsParts.caption) {
    context.font = `300 ${titleFontSize}px NanumSquareLight, NanumSquare, sans-serif`;
    context.fillText(secondsParts.caption, centerX, nextY);
    nextY += titleLineHeight;
  }

  nextY += secondsToDay;

  context.font = `300 ${dayFontSize}px NanumSquareLight, NanumSquare, sans-serif`;
  context.fillText(cardDisplay.dayLabel, centerX, nextY);
  nextY += dayLineHeight + dayToMessage;

  context.font = `300 ${messageFontSize}px NanumSquareLight, NanumSquare, sans-serif`;
  drawCenteredCanvasLines(context, messageLines, centerX, nextY, messageLineHeight);
  context.restore();

  return canvas.toDataURL("image/png");
}

async function savePngDataUrlToGallery(dataUrl: string, fileName: string) {
  const base64Data = dataUrl.replace(/^data:image\/png;base64,/, "");

  if (Capacitor.isNativePlatform()) {
    await GallerySaver.saveImage({ base64Data, fileName });
    return;
  }

  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = fileName;
  anchor.click();
}

async function saveLoveCardCaptureImage(event: SavedEvent) {
  const dataUrl = await createLoveCardCaptureDataUrl(event);
  const fileName = `d-second-${event.id}-${Date.now()}.png`;

  await savePngDataUrlToGallery(dataUrl, fileName);
}

async function saveLoveCardCaptureVideo(event: SavedEvent) {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("Video capture is only available in the native app.");
  }

  const cardDisplay = getSecondCardDisplayForEvent(event, new Date());
  const secondsParts = getSecondCardSecondsParts(cardDisplay);
  const textDefaults = getEventTextDefaults(event.eventType);

  await GallerySaver.saveVideo({
    title: normalizeCardText(event.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
    message: normalizeCardText(event.message, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
    countMode:
      cardDisplay.secondsSuffix === PROMISE_COUNTDOWN_ACTIVE_SUFFIX
        ? "down"
        : cardDisplay.secondsSuffix === PROMISE_COUNTDOWN_COMPLETE_SUFFIX
          ? "hold"
          : "up",
    secondsCaption: secondsParts.caption,
    secondsSuffix: secondsParts.suffixText,
    startTimeMs: buildLocalDateTime(event.selectedDate, event.selectedTime).getTime(),
    elapsedBaseMs: cardDisplay.counterMilliseconds,
    dayLabel: cardDisplay.dayLabel,
    selectedYear: event.selectedDate.year,
    selectedMonth: event.selectedDate.month,
    selectedDay: event.selectedDate.day,
    textOffsetY: normalizeCardTextOffsetY(event.textOffsetY),
    backgroundDimOpacity: normalizeCardBackgroundDimOpacity(event.backgroundDimOpacity),
    photoDataUrl: event.backgroundPhoto?.dataUrl,
    photoZoom: event.backgroundPhoto?.crop.zoom,
    photoX: event.backgroundPhoto?.crop.x,
    photoY: event.backgroundPhoto?.crop.y,
    fileName: `d-second-${event.id}-${Date.now()}.mp4`,
    width: CARD_VIDEO_WIDTH,
    height: CARD_VIDEO_HEIGHT,
    durationMs: CARD_VIDEO_DURATION_MS,
    frameRate: CARD_VIDEO_FRAME_RATE,
  });
}

function useElementSize<TElement extends HTMLElement>() {
  const [element, setElement] = useState<TElement | null>(null);
  const [elementSize, setElementSize] = useState({ width: 0, height: 0 });
  const elementRef: RefCallback<TElement> = useCallback((nextElement) => {
    setElement(nextElement);
  }, []);

  useEffect(() => {
    if (!element) {
      setElementSize({ width: 0, height: 0 });
      return;
    }

    const updateSize = () => {
      const rect = element.getBoundingClientRect();

      setElementSize({
        width: rect.width,
        height: rect.height,
      });
    };

    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, [element]);

  return [elementRef, elementSize] as const;
}

function getBackgroundPhotoLayout(
  frameSize: { width: number; height: number },
  naturalSize: { width: number; height: number },
  crop: BackgroundPhotoCrop,
) {
  if (!frameSize.width || !frameSize.height || !naturalSize.width || !naturalSize.height) {
    return {
      width: frameSize.width,
      height: frameSize.height,
      maxOffsetX: 0,
      maxOffsetY: 0,
      offsetX: 0,
      offsetY: 0,
    };
  }

  const frameRatio = frameSize.width / frameSize.height;
  const imageRatio = naturalSize.width / naturalSize.height;
  const baseSize =
    imageRatio > frameRatio
      ? {
          width: frameSize.height * imageRatio,
          height: frameSize.height,
        }
      : {
          width: frameSize.width,
          height: frameSize.width / imageRatio,
        };
  const width = baseSize.width * crop.zoom;
  const height = baseSize.height * crop.zoom;
  const maxOffsetX = Math.max(0, (width - frameSize.width) / 2);
  const maxOffsetY = Math.max(0, (height - frameSize.height) / 2);

  return {
    width,
    height,
    maxOffsetX,
    maxOffsetY,
    offsetX: crop.x * maxOffsetX,
    offsetY: crop.y * maxOffsetY,
  };
}

function getTouchDistance(firstTouch: TouchPoint, secondTouch: TouchPoint) {
  return Math.hypot(firstTouch.clientX - secondTouch.clientX, firstTouch.clientY - secondTouch.clientY);
}

function getTouchCenter(firstTouch: TouchPoint, secondTouch: TouchPoint) {
  return {
    clientX: (firstTouch.clientX + secondTouch.clientX) / 2,
    clientY: (firstTouch.clientY + secondTouch.clientY) / 2,
  };
}

function getEventTextDefaults(eventType: SavedEvent["eventType"]) {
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

function getDatePartsFromDate(dateTime: Date): DateParts {
  return {
    year: dateTime.getFullYear(),
    month: dateTime.getMonth() + 1,
    day: dateTime.getDate(),
  };
}

function getTimePartsFromDate(dateTime: Date): TimeParts {
  return {
    hour: dateTime.getHours(),
    minute: dateTime.getMinutes(),
    second: dateTime.getSeconds(),
  };
}

function normalizeTimerMinutes(value: number) {
  return clampNumber(
    Math.round(Number.isFinite(value) ? value : POMODORO_DEFAULT_FOCUS_MINUTES),
    POMODORO_MIN_MINUTES,
    POMODORO_MAX_MINUTES,
  );
}

function getTimerDurationMs(minutes: number) {
  return normalizeTimerMinutes(minutes) * 60_000;
}

function formatFocusDuration(durationMs: number) {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours.toLocaleString("ko-KR")}시간${String(minutes).padStart(2, "0")}분${String(seconds).padStart(2, "0")}초`;
}

function formatTimerClock(durationMs: number) {
  const totalSeconds = Math.max(0, Math.ceil(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

async function playFocusAlarm() {
  const AudioContextConstructor =
    window.AudioContext ??
    (window as unknown as {
      webkitAudioContext?: typeof AudioContext;
    }).webkitAudioContext;

  if (!AudioContextConstructor) {
    return;
  }

  try {
    const audioContext = new AudioContextConstructor();
    const baseTime = audioContext.currentTime;
    const frequencies = [880, 660];

    frequencies.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      const startTime = baseTime + index * 0.18;
      const endTime = startTime + 0.12;

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, startTime);
      gainNode.gain.setValueAtTime(0.0001, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.16, startTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, endTime);
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.start(startTime);
      oscillator.stop(endTime);
    });

    window.setTimeout(() => {
      void audioContext.close();
    }, 700);
  } catch {
    // Some browsers block audio until a user gesture; the timer itself should keep working.
  }
}

function getAbstinenceTitle(abstinenceMode: AbstinenceEventMode) {
  return abstinenceMode === "sober" ? "금주한지" : "금연한지";
}

function limitPromiseDetailText(value: string, maxLength: number) {
  return Array.from(value.replace(/\r\n?/g, "\n").split("\n").slice(0, 4).join("\n"))
    .slice(0, maxLength)
    .join("");
}

function normalizePromiseDetailText(value: string, maxLength: number) {
  return limitPromiseDetailText(value, maxLength).trim();
}

function normalizePromiseDetailFields(promiseDetails: PromiseDetailFields): PromiseDetailFields {
  return {
    when: normalizePromiseDetailText(promiseDetails.when, 80),
    where: normalizePromiseDetailText(promiseDetails.where, 80),
    withWhom: normalizePromiseDetailText(promiseDetails.withWhom, 80),
    memo: normalizePromiseDetailText(promiseDetails.memo, 160),
  };
}

function buildDateTimeForDay(baseDateTime: Date, dayOffset: number, timeParts: TimeParts) {
  return new Date(
    baseDateTime.getFullYear(),
    baseDateTime.getMonth(),
    baseDateTime.getDate() + dayOffset,
    timeParts.hour,
    timeParts.minute,
    timeParts.second,
  );
}

function formatDailyBoundaryTime(timeParts: TimeParts, dayOffset: DailySleepDayOffset = 0) {
  const timeText = formatTimeDisplay(timeParts);

  return dayOffset === 1 ? `다음날 ${timeText}` : timeText;
}

function getDailyBoundaryComparableSeconds(timeParts: TimeParts, dayOffset: DailySleepDayOffset = 0) {
  return (dayOffset * 24 + timeParts.hour) * 3600 + timeParts.minute * 60 + timeParts.second;
}

function isValidDailyTimeRange(wakeTime: TimeParts, sleepTime: TimeParts, sleepDayOffset: DailySleepDayOffset) {
  return getDailyBoundaryComparableSeconds(sleepTime, sleepDayOffset) > getDailyBoundaryComparableSeconds(wakeTime);
}

function formatDailyRemainingLabel(remainingMilliseconds: number) {
  const totalMinutes = Math.max(0, Math.floor(remainingMilliseconds / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `(${hours.toLocaleString("ko-KR")}시간 ${minutes}분)`;
}

function getDailyTimeFromExtendedHour(extendedHour: number): {
  dayOffset: DailySleepDayOffset;
  hour: number;
} {
  return {
    dayOffset: extendedHour >= 24 ? 1 : 0,
    hour: extendedHour % 24,
  };
}

function getExtendedHourFromDailyTime(timeParts: TimeParts, dayOffset: DailySleepDayOffset) {
  return timeParts.hour + dayOffset * 24;
}

function formatDailyHourOption(extendedHour: number) {
  if (extendedHour >= 24) {
    return `다음날 ${extendedHour - 24}시`;
  }

  return `${extendedHour}시`;
}

function getDailyRemainingMilliseconds(
  wakeTime: TimeParts,
  sleepTime: TimeParts,
  sleepDayOffset: DailySleepDayOffset,
  nowDateTime: Date,
) {
  const todayWakeDateTime = buildDateTimeForDay(nowDateTime, 0, wakeTime);
  const todaySleepDateTime = buildDateTimeForDay(todayWakeDateTime, sleepDayOffset, sleepTime);
  const yesterdayWakeDateTime = buildDateTimeForDay(nowDateTime, -1, wakeTime);
  const yesterdaySleepDateTime = buildDateTimeForDay(yesterdayWakeDateTime, sleepDayOffset, sleepTime);
  const nowTimeMs = nowDateTime.getTime();

  if (nowTimeMs >= yesterdayWakeDateTime.getTime() && nowTimeMs < yesterdaySleepDateTime.getTime()) {
    return Math.max(0, yesterdaySleepDateTime.getTime() - nowTimeMs);
  }

  if (nowTimeMs >= todayWakeDateTime.getTime() && nowTimeMs < todaySleepDateTime.getTime()) {
    return Math.max(0, todaySleepDateTime.getTime() - nowTimeMs);
  }

  return 0;
}

function getSecondCardDisplay(
  eventType: SavedEvent["eventType"],
  selectedDate: DateParts,
  selectedTime: TimeParts,
  nowDateTime: Date,
  countMode: SavedEventCountMode = getCategoryDefinition(eventType).countDirection,
  dailyOptions?: {
    sleepDayOffset: DailySleepDayOffset;
    sleepTime: TimeParts;
  },
) {
  if (eventType === "daily" && dailyOptions) {
    const counterMilliseconds = getDailyRemainingMilliseconds(
      selectedTime,
      dailyOptions.sleepTime,
      dailyOptions.sleepDayOffset,
      nowDateTime,
    );

    return {
      counterMilliseconds,
      dayLabel: formatDailyRemainingLabel(counterMilliseconds),
      secondsSuffix: PROMISE_COUNTDOWN_ACTIVE_SUFFIX,
    };
  }

  if (countMode === "down") {
    const countdownMetrics = getPromiseSecondMetrics(selectedDate, selectedTime, nowDateTime);

    return {
      counterMilliseconds: countdownMetrics.isPastTarget ? 0 : countdownMetrics.remainingMilliseconds,
      dayLabel: formatPromiseDayCount(countdownMetrics.dayDifference),
      secondsSuffix: countdownMetrics.isPastTarget
        ? PROMISE_COUNTDOWN_COMPLETE_SUFFIX
        : PROMISE_COUNTDOWN_ACTIVE_SUFFIX,
    };
  }

  const loveMetrics = getLoveSecondMetrics(selectedDate, selectedTime, nowDateTime);

  return {
    counterMilliseconds: loveMetrics.elapsedMilliseconds,
    dayLabel: formatLoveDayCount(loveMetrics.dayCount),
    secondsSuffix: "초",
  };
}

type SecondCardDisplay = ReturnType<typeof getSecondCardDisplay>;

function getSecondCardDisplayForEvent(event: SavedEvent, nowDateTime: Date) {
  return getSecondCardDisplay(
    event.eventType,
    event.selectedDate,
    event.selectedTime,
    nowDateTime,
    event.countMode,
    event.eventType === "daily"
      ? {
          sleepDayOffset: event.sleepDayOffset,
          sleepTime: event.sleepTime,
        }
      : undefined,
  );
}

function isCompletedCountdownCard(event: SavedEvent, cardDisplay: SecondCardDisplay) {
  return event.eventType !== "daily" && event.countMode === "down" && cardDisplay.counterMilliseconds <= 0;
}

function getSecondCardSecondsParts(cardDisplay: SecondCardDisplay) {
  const isCompleteCountdown = cardDisplay.secondsSuffix === PROMISE_COUNTDOWN_COMPLETE_SUFFIX;
  const secondsText = formatElapsedSeconds(cardDisplay.counterMilliseconds);
  const decimalSeparatorIndex = secondsText.lastIndexOf(".");
  const integerText = decimalSeparatorIndex >= 0 ? secondsText.slice(0, decimalSeparatorIndex) : secondsText;
  const decimalText = decimalSeparatorIndex >= 0 ? secondsText.slice(decimalSeparatorIndex) : "";
  const suffixText = isCompleteCountdown ? "초" : cardDisplay.secondsSuffix;

  return {
    integerText,
    decimalText,
    suffixText,
    valueText: `${secondsText}${suffixText}`,
    caption: isCompleteCountdown ? PROMISE_COUNTDOWN_COMPLETE_MESSAGE : "",
  };
}

function SecondCardSecondsText({
  cardDisplay,
  className,
  element = "p",
}: {
  cardDisplay: SecondCardDisplay;
  className: string;
  element?: "p" | "span";
}) {
  const secondsParts = getSecondCardSecondsParts(cardDisplay);
  const content = (
    <>
      <span className="second-card-seconds-value">
        <span>{secondsParts.integerText}</span>
        {secondsParts.decimalText ? (
          <span className="second-card-seconds-decimal">{secondsParts.decimalText}</span>
        ) : null}
        <span>{secondsParts.suffixText}</span>
      </span>
      {secondsParts.caption ? <span className="second-card-seconds-caption">{secondsParts.caption}</span> : null}
    </>
  );

  return element === "span" ? <span className={className}>{content}</span> : <p className={className}>{content}</p>;
}

function getLoveCardPresentationStyle(event: SavedEvent) {
  return {
    "--card-text-offset-y": `${event.textOffsetY}px`,
    "--card-background-dim-opacity": event.backgroundDimOpacity,
  } as CSSProperties;
}

function getLoveCardHomeWidgetStyle(event: SavedEvent) {
  return {
    "--card-text-offset-y": `${CARD_TEXT_OFFSET_Y_DEFAULT}px`,
    "--card-background-dim-opacity": event.backgroundDimOpacity,
  } as CSSProperties;
}

function CardBackgroundPhotoLayer({
  className = "",
  photo,
}: {
  className?: string;
  photo: CardBackgroundPhoto;
}) {
  const [frameRef, frameSize] = useElementSize<HTMLDivElement>();
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const layout = getBackgroundPhotoLayout(frameSize, naturalSize, photo.crop);
  const imageStyle: CSSProperties =
    layout.width && layout.height
      ? {
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `translate(calc(-50% + ${layout.offsetX}px), calc(-50% + ${layout.offsetY}px))`,
        }
      : {};

  return (
    <div className={`card-background-photo${className ? ` ${className}` : ""}`} ref={frameRef} aria-hidden="true">
      <img
        src={photo.dataUrl}
        alt=""
        draggable={false}
        style={imageStyle}
        onLoad={(event) => {
          setNaturalSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          });
        }}
      />
    </div>
  );
}

function BackgroundPhotoEditor({
  draftPhoto,
  isInteractive,
  onApply,
  onDraftPhotoChange,
}: {
  draftPhoto: CardBackgroundPhoto | null;
  isInteractive: boolean;
  onApply: (photo: CardBackgroundPhoto | null) => void;
  onDraftPhotoChange: (photo: CardBackgroundPhoto | null) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [frameRef, frameSize] = useElementSize<HTMLDivElement>();
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
    maxOffsetX: number;
    maxOffsetY: number;
  } | null>(null);
  const pinchStateRef = useRef<PinchGestureState | null>(null);
  const layout = draftPhoto ? getBackgroundPhotoLayout(frameSize, naturalSize, draftPhoto.crop) : null;
  const isPhotoLayoutReady = Boolean(draftPhoto && frameSize.width && frameSize.height && naturalSize.width && naturalSize.height);
  const imageStyle: CSSProperties =
    draftPhoto && isPhotoLayoutReady && layout?.width && layout.height
      ? {
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `translate(calc(-50% + ${layout.offsetX}px), calc(-50% + ${layout.offsetY}px))`,
        }
      : {
          opacity: 0,
        };

  useEffect(() => {
    setNaturalSize({ width: 0, height: 0 });
    dragStateRef.current = null;
    pinchStateRef.current = null;
  }, [draftPhoto?.dataUrl]);

  const updateDraftCrop = (getNextCrop: (currentCrop: BackgroundPhotoCrop) => BackgroundPhotoCrop) => {
    onDraftPhotoChange(
      draftPhoto
        ? {
            ...draftPhoto,
            crop: normalizeBackgroundCrop(getNextCrop(draftPhoto.crop)),
          }
        : null,
    );
  };

  const updateDraftCropDirectly = (nextCrop: BackgroundPhotoCrop) => {
    onDraftPhotoChange(
      draftPhoto
        ? {
            ...draftPhoto,
            crop: normalizeBackgroundCrop(nextCrop),
          }
        : null,
    );
  };

  const handleFileSelection = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) {
      return;
    }

    try {
      const nextPhoto = await createLocalBackgroundPhoto(file);
      onDraftPhotoChange(nextPhoto);
    } catch {
      onDraftPhotoChange(null);
    }
  };

  const handlePhotoSelection = async () => {
    if (!isInteractive || isPickingPhoto) {
      return;
    }

    if (!Capacitor.isNativePlatform()) {
      fileInputRef.current?.click();
      return;
    }

    setIsPickingPhoto(true);

    try {
      const nextPhoto = await pickNativeBackgroundPhoto();

      if (nextPhoto) {
        onDraftPhotoChange(nextPhoto);
      }
    } catch {
      // Cancellation or platform picker failure should keep the current draft intact.
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const startDragAt = (pointerId: number, clientX: number, clientY: number) => {
    if (!draftPhoto || !layout || !isPhotoLayoutReady || !isInteractive) {
      return;
    }

    dragStateRef.current = {
      pointerId,
      startClientX: clientX,
      startClientY: clientY,
      startOffsetX: layout.offsetX,
      startOffsetY: layout.offsetY,
      maxOffsetX: layout.maxOffsetX,
      maxOffsetY: layout.maxOffsetY,
    };
  };

  const moveDragAt = (pointerId: number, clientX: number, clientY: number) => {
    const dragState = dragStateRef.current;

    if (!draftPhoto || !dragState || dragState.pointerId !== pointerId) {
      return;
    }

    const nextOffsetX = dragState.startOffsetX + clientX - dragState.startClientX;
    const nextOffsetY = dragState.startOffsetY + clientY - dragState.startClientY;

    updateDraftCrop((currentCrop) => ({
      ...currentCrop,
      x: dragState.maxOffsetX ? clampNumber(nextOffsetX / dragState.maxOffsetX, -1, 1) : 0,
      y: dragState.maxOffsetY ? clampNumber(nextOffsetY / dragState.maxOffsetY, -1, 1) : 0,
    }));
  };

  const startDrag = (pointerEvent: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerEvent.pointerType === "touch") {
      return;
    }

    pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
    startDragAt(pointerEvent.pointerId, pointerEvent.clientX, pointerEvent.clientY);
  };

  const moveDrag = (pointerEvent: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerEvent.pointerType === "touch") {
      return;
    }

    moveDragAt(pointerEvent.pointerId, pointerEvent.clientX, pointerEvent.clientY);
  };

  const endDrag = (pointerEvent: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === pointerEvent.pointerId) {
      dragStateRef.current = null;
    }
  };

  const startTouchDrag = (touchEvent: ReactTouchEvent<HTMLDivElement>) => {
    if (touchEvent.touches.length >= 2) {
      const firstTouch = touchEvent.touches[0];
      const secondTouch = touchEvent.touches[1];

      if (!draftPhoto || !layout || !isPhotoLayoutReady || !firstTouch || !secondTouch) {
        return;
      }

      const startCenter = getTouchCenter(firstTouch, secondTouch);
      touchEvent.preventDefault();
      dragStateRef.current = null;
      pinchStateRef.current = {
        startDistance: Math.max(1, getTouchDistance(firstTouch, secondTouch)),
        startCenterX: startCenter.clientX,
        startCenterY: startCenter.clientY,
        startCrop: draftPhoto.crop,
        startOffsetX: layout.offsetX,
        startOffsetY: layout.offsetY,
      };
      return;
    }

    const touch = touchEvent.touches[0];

    if (!touch) {
      return;
    }

    pinchStateRef.current = null;
    touchEvent.preventDefault();
    startDragAt(touch.identifier, touch.clientX, touch.clientY);
  };

  const moveTouchDrag = (touchEvent: ReactTouchEvent<HTMLDivElement>) => {
    if (touchEvent.touches.length >= 2) {
      const firstTouch = touchEvent.touches[0];
      const secondTouch = touchEvent.touches[1];

      if (!draftPhoto || !firstTouch || !secondTouch) {
        return;
      }

      if (!pinchStateRef.current) {
        startTouchDrag(touchEvent);
        return;
      }

      touchEvent.preventDefault();

      const pinchState = pinchStateRef.current;
      const currentCenter = getTouchCenter(firstTouch, secondTouch);
      const nextZoom = clampNumber(
        pinchState.startCrop.zoom * (getTouchDistance(firstTouch, secondTouch) / pinchState.startDistance),
        BACKGROUND_PHOTO_MIN_ZOOM,
        BACKGROUND_PHOTO_MAX_ZOOM,
      );
      const nextLayout = getBackgroundPhotoLayout(frameSize, naturalSize, {
        ...pinchState.startCrop,
        zoom: nextZoom,
      });
      const nextOffsetX = pinchState.startOffsetX + currentCenter.clientX - pinchState.startCenterX;
      const nextOffsetY = pinchState.startOffsetY + currentCenter.clientY - pinchState.startCenterY;

      updateDraftCropDirectly({
        ...pinchState.startCrop,
        zoom: nextZoom,
        x: nextLayout.maxOffsetX ? clampNumber(nextOffsetX / nextLayout.maxOffsetX, -1, 1) : 0,
        y: nextLayout.maxOffsetY ? clampNumber(nextOffsetY / nextLayout.maxOffsetY, -1, 1) : 0,
      });
      return;
    }

    const touch = Array.from(touchEvent.touches).find(
      (currentTouch) => currentTouch.identifier === dragStateRef.current?.pointerId,
    );

    if (!touch) {
      return;
    }

    touchEvent.preventDefault();
    moveDragAt(touch.identifier, touch.clientX, touch.clientY);
  };

  const endTouchDrag = () => {
    dragStateRef.current = null;
    pinchStateRef.current = null;
  };

  return (
    <div className="background-photo-editor">
      <input
        className="background-photo-editor__input"
        ref={fileInputRef}
        type="file"
        accept="image/*"
        tabIndex={-1}
        onChange={(event) => {
          void handleFileSelection(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <button
        className="background-photo-editor__select"
        type="button"
        disabled={!isInteractive || isPickingPhoto}
        onClick={() => void handlePhotoSelection()}
      >
        {isPickingPhoto ? "사진 여는 중" : draftPhoto ? "사진 변경" : "사진 추가"}
      </button>

      {draftPhoto ? (
        <>
          <div
            className="background-photo-editor__frame"
            ref={frameRef}
            aria-label="배경 사진 4:5 미리보기"
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onTouchStart={startTouchDrag}
            onTouchMove={moveTouchDrag}
            onTouchEnd={endTouchDrag}
            onTouchCancel={endTouchDrag}
          >
            <img
              key={draftPhoto.dataUrl}
              src={draftPhoto.dataUrl}
              alt=""
              draggable={false}
              style={imageStyle}
              onLoad={(event) => {
                setNaturalSize({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                });
              }}
            />
          </div>
          <div className="background-photo-editor__actions">
            <button
              className="background-photo-editor__apply"
              type="button"
              disabled={!isInteractive}
              onClick={() => onApply(draftPhoto)}
            >
              적용
            </button>
            <button
              className="background-photo-editor__remove"
              type="button"
              disabled={!isInteractive}
              onClick={() => {
                onDraftPhotoChange(null);
                onApply(null);
              }}
            >
              삭제
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

// Temporary visual placeholder. Remove this component when real categories are added.
function CategorySlotIcon({ categoryId, fallbackIcon }: { categoryId: EventCategoryId; fallbackIcon: string }) {
  if (categoryId === "fandom") {
    return <img className="category-slot-preview__image-icon" src="/category-icons/fandom-hand-heart.png" alt="" />;
  }

  if (categoryId === "pet") {
    return <img className="category-slot-preview__image-icon" src="/category-icons/pet-paw.png" alt="" />;
  }

  if (categoryId === "promise") {
    return <img className="category-slot-preview__image-icon" src="/category-icons/promise-pinky.png" alt="" />;
  }

  if (categoryId === "abstinence") {
    return <img className="category-slot-preview__image-icon" src="/category-icons/abstinence-ban.png" alt="" />;
  }

  if (categoryId === "travel") {
    return <img className="category-slot-preview__image-icon" src="/category-icons/travel-plane.png" alt="" />;
  }

  if (categoryId === "military") {
    return (
      <svg className="category-slot-preview__rank-icon" aria-hidden="true" viewBox="0 0 40 40">
        <rect x="7" y="7" width="26" height="4.5" />
        <rect x="7" y="15" width="26" height="4.5" />
        <rect x="7" y="23" width="26" height="4.5" />
        <rect x="7" y="31" width="26" height="4.5" />
      </svg>
    );
  }

  if (categoryId === "daily") {
    return (
      <svg className="category-slot-preview__sun-icon" aria-hidden="true" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="7" />
        <path d="M20 4v6M20 30v6M4 20h6M30 20h6M8.7 8.7l4.2 4.2M27.1 27.1l4.2 4.2M31.3 8.7l-4.2 4.2M12.9 27.1l-4.2 4.2" />
      </svg>
    );
  }

  if (categoryId === "custom") {
    return (
      <svg className="category-slot-preview__empty-square-icon" aria-hidden="true" viewBox="0 0 40 40">
        <rect x="10" y="10" width="20" height="20" rx="0" />
      </svg>
    );
  }

  return <>{fallbackIcon}</>;
}

function CategorySlotPreview({
  initialCategoryId,
  isInteractive,
  onSaveLoveEvent,
}: {
  initialCategoryId: EventCategoryId | null;
  isInteractive: boolean;
  onSaveLoveEvent: (eventInput: SaveEventInput) => void;
}) {
  const [selectedSlotId, setSelectedSlotId] = useState<CategorySlotId | null>(initialCategoryId);
  const [isMoreCategoryOpen, setIsMoreCategoryOpen] = useState(() =>
    Boolean(
      initialCategoryId &&
        CATEGORY_MORE_SLOTS.some(
          (categorySlot) => categorySlot.kind === "category" && categorySlot.category.id === initialCategoryId,
        ),
    ),
  );
  const selectedCategorySlot = CATEGORY_SLOTS.find(
    (categorySlot) => categorySlot.kind === "category" && getCategorySlotId(categorySlot) === selectedSlotId,
  );
  const moreCategorySlotIds = new Set(CATEGORY_MORE_SLOTS.map((categorySlot) => getCategorySlotId(categorySlot)));

  const renderCategorySlot = (categorySlot: (typeof CATEGORY_SLOTS)[number]) => {
    const slotId = getCategorySlotId(categorySlot);
    const isSelected = selectedSlotId === slotId;
    const itemClassName =
      categorySlot.kind === "category" && categorySlot.category.className ? ` ${categorySlot.category.className}` : "";

    return (
      <button
        className={`category-slot-preview__item${itemClassName}${
          isSelected ? " category-slot-preview__item--selected" : ""
        }`}
        type="button"
        aria-label={categorySlot.kind === "category" ? categorySlot.category.label : categorySlot.label}
        aria-pressed={isSelected}
        disabled={!isInteractive}
        key={slotId}
        onClick={() => setSelectedSlotId(slotId)}
      >
        {categorySlot.kind === "category" ? (
          <>
            <span className="category-slot-preview__icon" aria-hidden="true">
              <CategorySlotIcon categoryId={categorySlot.category.id} fallbackIcon={categorySlot.category.icon} />
            </span>
            <span className="category-slot-preview__label">{categorySlot.category.label}</span>
          </>
        ) : null}
      </button>
    );
  };

  const toggleMoreCategories = () => {
    if (isMoreCategoryOpen && selectedSlotId && moreCategorySlotIds.has(selectedSlotId)) {
      setSelectedSlotId(null);
    }

    setIsMoreCategoryOpen((isOpen) => !isOpen);
  };

  return (
    <>
      <div className="category-slot-preview">
        {CATEGORY_PRIMARY_SLOTS.map(renderCategorySlot)}
        <button
          className={`category-slot-preview__item category-slot-preview__item--more${
            isMoreCategoryOpen ? " category-slot-preview__item--selected" : ""
          }`}
          type="button"
          aria-expanded={isMoreCategoryOpen}
          aria-label={isMoreCategoryOpen ? "더보기 닫기" : "더보기 열기"}
          disabled={!isInteractive}
          onClick={toggleMoreCategories}
        >
          <span className="category-slot-preview__icon" aria-hidden="true">
            ...
          </span>
          <span className="category-slot-preview__label">더보기</span>
        </button>
      </div>
      {isMoreCategoryOpen ? (
        <div className="category-slot-preview-more" aria-label="더보기 카테고리">
          <div className="category-slot-preview category-slot-preview--more">
            {CATEGORY_MORE_SLOTS.map(renderCategorySlot)}
          </div>
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "love" ? (
        <div className="category-form-preview">
          <p className="category-form-preview__prompt">{selectedCategorySlot.category.prompt}</p>
          <DateEntryPreview isInteractive={isInteractive} onSaveLoveEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "exam" ? (
        <div className="category-form-preview">
          <ExamEntryPreview isInteractive={isInteractive} onSaveExamEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "pet" ? (
        <div className="category-form-preview">
          <PetEntryPreview isInteractive={isInteractive} onSavePetEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "fandom" ? (
        <div className="category-form-preview">
          <FandomEntryPreview isInteractive={isInteractive} onSaveFandomEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "abstinence" ? (
        <div className="category-form-preview">
          <AbstinenceEntryPreview isInteractive={isInteractive} onSaveAbstinenceEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "daily" ? (
        <div className="category-form-preview">
          <DailyEntryPreview isInteractive={isInteractive} onSaveDailyEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "custom" ? (
        <div className="category-form-preview">
          <CustomEntryPreview isInteractive={isInteractive} onSaveCustomEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && selectedCategorySlot.category.id === "promise" ? (
        <div className="category-form-preview">
          <p className="category-form-preview__prompt">{selectedCategorySlot.category.prompt}</p>
          <PromiseDateEntryPreview isInteractive={isInteractive} onSavePromiseEvent={onSaveLoveEvent} />
        </div>
      ) : null}
      {selectedCategorySlot?.kind === "category" && isSimpleEntryCategoryId(selectedCategorySlot.category.id) ? (
        <div className="category-form-preview">
          <SimpleCategoryEntryPreview
            categoryId={selectedCategorySlot.category.id}
            isInteractive={isInteractive}
            onSaveSimpleEvent={onSaveLoveEvent}
          />
        </div>
      ) : null}
    </>
  );
}

function SimpleCategoryEntryPreview({
  categoryId,
  isInteractive,
  onSaveSimpleEvent,
}: {
  categoryId: SimpleEventCategoryId;
  isInteractive: boolean;
  onSaveSimpleEvent: (eventInput: SaveEventInput) => void;
}) {
  const entryConfig = SIMPLE_CATEGORY_ENTRY_CONFIGS[categoryId];
  const [cardTitle, setCardTitle] = useState(entryConfig.defaultTitle);
  const [cardMessage, setCardMessage] = useState(entryConfig.defaultMessage);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, entryConfig.defaultTitle, SECOND_CARD_TITLE_MAX_LENGTH);
  const previewMessage = normalizeCardText(cardMessage, entryConfig.defaultMessage, SECOND_CARD_MESSAGE_MAX_LENGTH);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setCardTitle(entryConfig.defaultTitle);
    setCardMessage(entryConfig.defaultMessage);
    setSelectedDate(null);
    setSelectedTime(getDefaultTimeParts());
    setSaveError("");
  }, [categoryId, entryConfig.defaultMessage, entryConfig.defaultTitle]);

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const saveSimpleEvent = () => {
    if (!selectedDate) {
      setSaveError("시간을 설정해주세요.");
      return;
    }

    if (entryConfig.countMode === "up" && isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 저장할 수 없어요.");
      return;
    }

    if (entryConfig.countMode === "down" && !isFutureDateTime(selectedDate, selectedTime)) {
      window.alert("이미 지난 시간입니다.");
      setSaveError("이미 지난 시간은 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveSimpleEvent({
      eventType: categoryId,
      countMode: entryConfig.countMode,
      title: previewTitle,
      message: previewMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="date-entry-preview">
      <label className="promise-title-entry">
        <span>{entryConfig.titlePrompt}</span>
        <textarea
          value={cardTitle}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder={entryConfig.defaultTitle}
          onChange={(event) => {
            setCardTitle(limitCardText(event.currentTarget.value, SECOND_CARD_TITLE_MAX_LENGTH));
            setSaveError("");
          }}
        />
      </label>

      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>{entryConfig.datePrompt}</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          minDate={entryConfig.countMode === "down" ? getTodayParts() : null}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      {selectedDate ? (
        <>
          <label className="promise-title-entry">
            <span>{entryConfig.messagePrompt}</span>
            <textarea
              value={cardMessage}
              maxLength={SECOND_CARD_MESSAGE_MAX_LENGTH}
              rows={1}
              disabled={!isInteractive}
              placeholder={entryConfig.defaultMessage}
              onChange={(event) => {
                setCardMessage(limitCardText(event.currentTarget.value, SECOND_CARD_MESSAGE_MAX_LENGTH));
                setSaveError("");
              }}
            />
          </label>
          <LoveSecondCard
            cardRef={resultCardRef}
            countMode={entryConfig.countMode}
            eventType={categoryId}
            title={previewTitle}
            message={previewMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">터치해서 수정해보세요</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={saveSimpleEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function DailyEntryPreview({
  isInteractive,
  onSaveDailyEvent,
}: {
  isInteractive: boolean;
  onSaveDailyEvent: (eventInput: SaveEventInput) => void;
}) {
  const [wakeTime, setWakeTime] = useState<TimeParts>(DAILY_DEFAULT_WAKE_TIME);
  const [sleepTime, setSleepTime] = useState<TimeParts>(DAILY_DEFAULT_SLEEP_TIME);
  const [sleepDayOffset, setSleepDayOffset] = useState<DailySleepDayOffset>(DAILY_DEFAULT_SLEEP_DAY_OFFSET);
  const [isWakeConfirmed, setIsWakeConfirmed] = useState(false);
  const [isSleepConfirmed, setIsSleepConfirmed] = useState(false);
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const selectedDate = getTodayParts();
  const isReady = isWakeConfirmed && isSleepConfirmed;

  useEffect(() => {
    if (!isReady) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isReady, sleepDayOffset, sleepTime, wakeTime]);

  const validateDailyRange = () => {
    return isValidDailyTimeRange(wakeTime, sleepTime, sleepDayOffset);
  };

  const saveDailyEvent = () => {
    if (!isReady) {
      setSaveError("일어나는 시간과 자는 시간을 확인해주세요.");
      return;
    }

    if (!validateDailyRange()) {
      setSaveError("자는 시간은 일어나는 시간 이후로 설정해주세요.");
      return;
    }

    setSaveError("");
    onSaveDailyEvent({
      eventType: "daily",
      title: DAILY_CARD_DEFAULT_TITLE,
      message: DAILY_CARD_DEFAULT_MESSAGE,
      selectedDate,
      selectedTime: wakeTime,
      sleepTime,
      sleepDayOffset,
    });
  };

  return (
    <div className="date-entry-preview">
      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>일어나는시간이 언제인가요?</span>
        </p>
        <TimeSelector
          isInteractive={isInteractive}
          selectedTime={wakeTime}
          onSelectedTimeChange={(nextTime) => {
            setWakeTime(nextTime);
            setIsWakeConfirmed(true);
            setSaveError("");
          }}
        />
      </div>

      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>자는시간이 언제인가요?</span>
        </p>
        <DailySleepTimeSelector
          isInteractive={isInteractive}
          selectedDayOffset={sleepDayOffset}
          selectedTime={sleepTime}
          onSelectedSleepTimeChange={(nextTime, nextDayOffset) => {
            setSleepTime(nextTime);
            setSleepDayOffset(nextDayOffset);
            setIsSleepConfirmed(true);
            setSaveError("");
          }}
        />
      </div>

      {isReady ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            dailySleepDayOffset={sleepDayOffset}
            dailySleepTime={sleepTime}
            eventType="daily"
            title={DAILY_CARD_DEFAULT_TITLE}
            message={DAILY_CARD_DEFAULT_MESSAGE}
            selectedDate={selectedDate}
            selectedTime={wakeTime}
            onTitleChange={() => undefined}
            onMessageChange={() => undefined}
          />
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={saveDailyEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function CustomEntryPreview({
  isInteractive,
  onSaveCustomEvent,
}: {
  isInteractive: boolean;
  onSaveCustomEvent: (eventInput: SaveEventInput) => void;
}) {
  const [countMode, setCountMode] = useState<SavedEventCountMode | null>(null);
  const [cardTitle, setCardTitle] = useState("");
  const [cardMessage, setCardMessage] = useState("");
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, CUSTOM_CARD_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);
  const previewMessage = normalizeCardText(cardMessage, CUSTOM_CARD_DEFAULT_MESSAGE, SECOND_CARD_MESSAGE_MAX_LENGTH);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const saveCustomEvent = () => {
    if (!countMode) {
      setSaveError("시간 방향을 선택해주세요.");
      return;
    }

    if (!selectedDate) {
      setSaveError("시간을 설정해주세요.");
      return;
    }

    if (countMode === "up" && isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 직접생성 카드로 저장할 수 없어요.");
      return;
    }

    if (countMode === "down" && !isFutureDateTime(selectedDate, selectedTime)) {
      window.alert("이미 지난 시간입니다.");
      setSaveError("이미 지난 시간은 D-DAY 카드로 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveCustomEvent({
      eventType: "custom",
      countMode,
      title: previewTitle,
      message: previewMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="date-entry-preview">
      <div className="custom-mode-picker" aria-label="직접생성 시간 방향">
        <button
          className={`custom-mode-picker__button${countMode === "up" ? " is-selected" : ""}`}
          type="button"
          disabled={!isInteractive}
          onClick={() => {
            setCountMode("up");
            setSelectedDate(null);
            setSaveError("");
          }}
        >
          과거(D+DAY)
        </button>
        <button
          className={`custom-mode-picker__button${countMode === "down" ? " is-selected" : ""}`}
          type="button"
          disabled={!isInteractive}
          onClick={() => {
            setCountMode("down");
            setSelectedDate(null);
            setSaveError("");
          }}
        >
          미래(D-DAY)
        </button>
      </div>

      {countMode ? (
        <>
      <label className="promise-title-entry">
        <span>어떤 시간을 기억할까요?</span>
        <textarea
          value={cardTitle}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder={CUSTOM_CARD_DEFAULT_TITLE}
          onChange={(event) => {
            setCardTitle(limitCardText(event.currentTarget.value, SECOND_CARD_TITLE_MAX_LENGTH));
            setSaveError("");
          }}
        />
      </label>

      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>시간설정</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          minDate={countMode === "down" ? getTodayParts() : null}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      {selectedDate ? (
        <>
          <label className="promise-title-entry">
            <span>한줄메모</span>
            <textarea
              value={cardMessage}
              maxLength={SECOND_CARD_MESSAGE_MAX_LENGTH}
              rows={1}
              disabled={!isInteractive}
              placeholder={CUSTOM_CARD_DEFAULT_MESSAGE}
              onChange={(event) => {
                setCardMessage(limitCardText(event.currentTarget.value, SECOND_CARD_MESSAGE_MAX_LENGTH));
                setSaveError("");
              }}
            />
          </label>
          <LoveSecondCard
            cardRef={resultCardRef}
            countMode={countMode}
            eventType="custom"
            title={previewTitle}
            message={previewMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{CUSTOM_CARD_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={saveCustomEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
        </>
      ) : saveError ? (
        <p className="second-result-save-error" role="alert">
          {saveError}
        </p>
      ) : null}
    </div>
  );
}

function ExamEntryPreview({
  isInteractive,
  onSaveExamEvent,
}: {
  isInteractive: boolean;
  onSaveExamEvent: (eventInput: SaveEventInput) => void;
}) {
  const [minDate] = useState(() => getTodayParts());
  const [cardTitle, setCardTitle] = useState("");
  const [cardMessage, setCardMessage] = useState(EXAM_CARD_DEFAULT_MESSAGE);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, EXAM_CARD_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setCardMessage(EXAM_CARD_DEFAULT_MESSAGE);
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const saveExamEvent = () => {
    if (!selectedDate) {
      setSaveError("시험 날짜를 선택해주세요.");
      return;
    }

    if (!isFutureDateTime(selectedDate, selectedTime)) {
      window.alert("이미 지난 시간입니다.");
      setSaveError("이미 지난 시험은 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveExamEvent({
      eventType: "exam",
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="date-entry-preview">
      <label className="promise-title-entry">
        <span>어떤시험인가요?</span>
        <textarea
          value={cardTitle}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder={EXAM_CARD_DEFAULT_TITLE}
          onChange={(event) => {
            setCardTitle(limitCardText(event.currentTarget.value, SECOND_CARD_TITLE_MAX_LENGTH));
            setSaveError("");
          }}
        />
      </label>

      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>언제인가요?</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          minDate={minDate}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      {selectedDate ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="exam"
            title={previewTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{EXAM_CARD_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button
            className="second-result-save-button"
            type="button"
            disabled={!isInteractive}
            onClick={saveExamEvent}
          >
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function PetEntryPreview({
  isInteractive,
  onSavePetEvent,
}: {
  isInteractive: boolean;
  onSavePetEvent: (eventInput: SaveEventInput) => void;
}) {
  const [cardTitle, setCardTitle] = useState("");
  const [cardMessage, setCardMessage] = useState(PET_CARD_DEFAULT_MESSAGE);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, PET_CARD_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setCardMessage(PET_CARD_DEFAULT_MESSAGE);
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const savePetEvent = () => {
    if (!cardTitle.trim()) {
      setSaveError("반려동물 이름을 적어주세요.");
      return;
    }

    if (!selectedDate) {
      setSaveError("함께한 첫 순간을 선택해주세요.");
      return;
    }

    if (isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 함께한 시간으로 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSavePetEvent({
      eventType: "pet",
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="date-entry-preview">
      <label className="promise-title-entry">
        <span>반려동물 이름을 적어주세요.</span>
        <textarea
          value={cardTitle}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder="예: 초코"
          onChange={(event) => {
            setCardTitle(limitCardText(event.currentTarget.value, SECOND_CARD_TITLE_MAX_LENGTH));
            setSaveError("");
          }}
        />
      </label>

      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>함께한 첫 순간을 떠올려봐요.</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      {selectedDate ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="pet"
            title={previewTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{PET_CARD_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={savePetEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function FandomEntryPreview({
  isInteractive,
  onSaveFandomEvent,
}: {
  isInteractive: boolean;
  onSaveFandomEvent: (eventInput: SaveEventInput) => void;
}) {
  const [selectedMode, setSelectedMode] = useState<FandomEventMode | null>(null);
  const modes: Array<{ id: FandomEventMode; label: string }> = [
    { id: "debut", label: "데뷔" },
    { id: "comeback", label: "컴백" },
    { id: "fanSince", label: "덕질시작한지" },
  ];

  return (
    <div className="fandom-entry-preview">
      <div className="fandom-mode-picker" aria-label="덕질 시간 선택">
        {modes.map((mode) => (
          <button
            className={`fandom-mode-picker__button${selectedMode === mode.id ? " is-selected" : ""}`}
            type="button"
            disabled={!isInteractive}
            key={mode.id}
            onClick={() => setSelectedMode(mode.id)}
          >
            {mode.label}
          </button>
        ))}
      </div>

      {selectedMode === "debut" ? (
        <FandomDebutEntryPreview isInteractive={isInteractive} onSaveFandomEvent={onSaveFandomEvent} />
      ) : null}
      {selectedMode === "comeback" ? (
        <FandomComebackEntryPreview isInteractive={isInteractive} onSaveFandomEvent={onSaveFandomEvent} />
      ) : null}
      {selectedMode === "fanSince" ? (
        <FandomFanSinceEntryPreview isInteractive={isInteractive} onSaveFandomEvent={onSaveFandomEvent} />
      ) : null}
    </div>
  );
}

function FandomDebutEntryPreview({
  isInteractive,
  onSaveFandomEvent,
}: {
  isInteractive: boolean;
  onSaveFandomEvent: (eventInput: SaveEventInput) => void;
}) {
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [customName, setCustomName] = useState("");
  const [cardTitle, setCardTitle] = useState("");
  const [cardMessage, setCardMessage] = useState(FANDOM_DEBUT_DEFAULT_MESSAGE);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const isCustomSelected = selectedPresetId === FANDOM_DEBUT_DIRECT_ID;
  const previewTitle = normalizeCardText(cardTitle, FANDOM_CARD_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const selectDebutPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    setSaveError("");
    setCardMessage(FANDOM_DEBUT_DEFAULT_MESSAGE);

    if (presetId === FANDOM_DEBUT_DIRECT_ID) {
      setCustomName("");
      setCardTitle("");
      setSelectedDate(null);
      setSelectedTime(getDefaultTimeParts());
      return;
    }

    const selectedPreset = FANDOM_DEBUT_PRESETS.find((preset) => preset.id === presetId);

    if (!selectedPreset) {
      return;
    }

    setCustomName(selectedPreset.label);
    setCardTitle(selectedPreset.title);
    setSelectedDate(selectedPreset.selectedDate);
    setSelectedTime(selectedPreset.selectedTime);
  };

  const updateCustomName = (nextName: string) => {
    const limitedName = limitCardText(nextName, SECOND_CARD_TITLE_MAX_LENGTH);
    const normalizedName = limitedName.trim();

    setCustomName(limitedName);
    setCardTitle(normalizedName ? `${normalizedName} 데뷔한지` : "");
    setSaveError("");
  };

  const saveDebutEvent = () => {
    if (!customName.trim()) {
      setSaveError("누구를 덕질중인지 적어주세요.");
      return;
    }

    if (!selectedDate) {
      setSaveError("데뷔일을 선택해주세요.");
      return;
    }

    if (isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 데뷔일로 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveFandomEvent({
      eventType: "fandom",
      fandomMode: "debut",
      countMode: "up",
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="fandom-subform">
      <div className="fandom-debut-strip" aria-label="데뷔 그룹 선택">
        <button
          className={`fandom-debut-strip__button${selectedPresetId === FANDOM_DEBUT_DIRECT_ID ? " is-selected" : ""}`}
          type="button"
          disabled={!isInteractive}
          onClick={() => selectDebutPreset(FANDOM_DEBUT_DIRECT_ID)}
        >
          직접설정
        </button>
        {FANDOM_DEBUT_PRESETS.map((preset) => (
          <button
            className={`fandom-debut-strip__button${selectedPresetId === preset.id ? " is-selected" : ""}`}
            type="button"
            disabled={!isInteractive}
            key={preset.id}
            onClick={() => selectDebutPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {isCustomSelected ? (
        <>
          <label className="promise-title-entry">
            <span>누구를 덕질중인가요?</span>
            <textarea
              value={customName}
              maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
              rows={1}
              disabled={!isInteractive}
              placeholder="예: 에스파"
              onChange={(event) => updateCustomName(event.currentTarget.value)}
            />
          </label>
          <div className="category-date-entry">
            <p className="time-entry-preview__prompt">
              <span>데뷔일이 언제인가요?</span>
            </p>
            <DateSelector
              isInteractive={isInteractive}
              selectedDate={selectedDate}
              onSelectedDateChange={(nextDate) => {
                setSelectedDate(nextDate);
                setSaveError("");
              }}
            />
            {selectedDate ? (
              <TimeSelector
                isInteractive={isInteractive}
                selectedTime={selectedTime}
                onSelectedTimeChange={(nextTime) => {
                  setSelectedTime(nextTime);
                  setSaveError("");
                }}
              />
            ) : null}
          </div>
        </>
      ) : null}

      {selectedDate ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="fandom"
            countMode="up"
            title={previewTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{FANDOM_DEBUT_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={saveDebutEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function FandomComebackEntryPreview({
  isInteractive,
  onSaveFandomEvent,
}: {
  isInteractive: boolean;
  onSaveFandomEvent: (eventInput: SaveEventInput) => void;
}) {
  const [minDate] = useState(() => getTodayParts());
  const [cardTitle, setCardTitle] = useState(FANDOM_COMEBACK_DEFAULT_TITLE);
  const [cardMessage, setCardMessage] = useState(FANDOM_COMEBACK_DEFAULT_MESSAGE);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, FANDOM_COMEBACK_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const saveComebackEvent = () => {
    if (!selectedDate) {
      setSaveError("컴백일을 선택해주세요.");
      return;
    }

    if (!isFutureDateTime(selectedDate, selectedTime)) {
      window.alert("이미 지난 시간입니다.");
      setSaveError("이미 지난 컴백일은 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveFandomEvent({
      eventType: "fandom",
      fandomMode: "comeback",
      countMode: "down",
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="fandom-subform">
      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>컴백일이 언제인가요?</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          minDate={minDate}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      <label className="promise-title-entry">
        <span>메모를 남겨주세요</span>
        <textarea
          value={cardTitle}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder={FANDOM_COMEBACK_DEFAULT_TITLE}
          onChange={(event) => {
            setCardTitle(limitCardText(event.currentTarget.value, SECOND_CARD_TITLE_MAX_LENGTH));
            setSaveError("");
          }}
        />
      </label>

      {selectedDate ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="fandom"
            countMode="down"
            title={previewTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{FANDOM_COMEBACK_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={saveComebackEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function FandomFanSinceEntryPreview({
  isInteractive,
  onSaveFandomEvent,
}: {
  isInteractive: boolean;
  onSaveFandomEvent: (eventInput: SaveEventInput) => void;
}) {
  const [fandomName, setFandomName] = useState("");
  const [cardTitle, setCardTitle] = useState("");
  const [cardMessage, setCardMessage] = useState(FANDOM_FAN_SINCE_DEFAULT_MESSAGE);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, FANDOM_CARD_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setCardMessage(FANDOM_FAN_SINCE_DEFAULT_MESSAGE);
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const updateFandomName = (nextName: string) => {
    const limitedName = limitCardText(nextName, SECOND_CARD_TITLE_MAX_LENGTH);
    const normalizedName = limitedName.trim();

    setFandomName(limitedName);
    setCardTitle(normalizedName ? `${normalizedName}을 좋아한지` : "");
    setSaveError("");
  };

  const saveFanSinceEvent = () => {
    if (!fandomName.trim()) {
      setSaveError("누구를 덕질하는지 적어주세요.");
      return;
    }

    if (!selectedDate) {
      setSaveError("언제부터 덕질했는지 선택해주세요.");
      return;
    }

    if (isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 덕질 시작일로 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveFandomEvent({
      eventType: "fandom",
      fandomMode: "fanSince",
      countMode: "up",
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="fandom-subform">
      <label className="promise-title-entry">
        <span>누구를 덕질하나요?</span>
        <textarea
          value={fandomName}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder="예: 에스파"
          onChange={(event) => updateFandomName(event.currentTarget.value)}
        />
      </label>

      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>언제부터 덕질했나요?</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      <label className="promise-title-entry">
        <span>메모를 남겨주세요</span>
        <textarea
          value={cardMessage}
          maxLength={SECOND_CARD_MESSAGE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder={FANDOM_FAN_SINCE_DEFAULT_MESSAGE}
          onChange={(event) => {
            setCardMessage(limitCardText(event.currentTarget.value, SECOND_CARD_MESSAGE_MAX_LENGTH));
            setSaveError("");
          }}
        />
      </label>

      {selectedDate ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="fandom"
            countMode="up"
            title={previewTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{FANDOM_FAN_SINCE_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button className="second-result-save-button" type="button" disabled={!isInteractive} onClick={saveFanSinceEvent}>
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function AbstinenceEntryPreview({
  isInteractive,
  onSaveAbstinenceEvent,
}: {
  isInteractive: boolean;
  onSaveAbstinenceEvent: (eventInput: SaveEventInput) => void;
}) {
  const [selectedMode, setSelectedMode] = useState<AbstinenceEventMode | null>(null);
  const [isCustomSettingOpen, setIsCustomSettingOpen] = useState(false);
  const modes: Array<{ id: AbstinenceEventMode; label: string }> = [
    { id: "sober", label: "금주" },
    { id: "smokeFree", label: "금연" },
  ];

  const saveCurrentTimeEvent = (abstinenceMode: AbstinenceEventMode) => {
    const nowDateTime = new Date();

    onSaveAbstinenceEvent({
      eventType: "abstinence",
      abstinenceMode,
      title: getAbstinenceTitle(abstinenceMode),
      message: ABSTINENCE_CARD_DEFAULT_MESSAGE,
      selectedDate: getDatePartsFromDate(nowDateTime),
      selectedTime: getTimePartsFromDate(nowDateTime),
    });
  };

  const selectMode = (abstinenceMode: AbstinenceEventMode) => {
    setSelectedMode(abstinenceMode);
    setIsCustomSettingOpen(false);
  };

  return (
    <div className="fandom-entry-preview">
      <div className="fandom-mode-picker" aria-label="금주 금연 선택">
        {modes.map((mode) => (
          <button
            className={`fandom-mode-picker__button${selectedMode === mode.id ? " is-selected" : ""}`}
            type="button"
            disabled={!isInteractive}
            key={mode.id}
            onClick={() => selectMode(mode.id)}
          >
            {mode.label}
          </button>
        ))}
      </div>

      {selectedMode ? (
        <div className="fandom-mode-picker" aria-label="시작 시간 선택">
          <button
            className="fandom-mode-picker__button"
            type="button"
            disabled={!isInteractive}
            onClick={() => saveCurrentTimeEvent(selectedMode)}
          >
            지금부터
          </button>
          <button
            className={`fandom-mode-picker__button${isCustomSettingOpen ? " is-selected" : ""}`}
            type="button"
            disabled={!isInteractive}
            onClick={() => setIsCustomSettingOpen(true)}
          >
            직접설정
          </button>
        </div>
      ) : null}

      {selectedMode && isCustomSettingOpen ? (
        <AbstinenceCustomEntryPreview
          abstinenceMode={selectedMode}
          isInteractive={isInteractive}
          onSaveAbstinenceEvent={onSaveAbstinenceEvent}
        />
      ) : null}
    </div>
  );
}

function AbstinenceCustomEntryPreview({
  abstinenceMode,
  isInteractive,
  onSaveAbstinenceEvent,
}: {
  abstinenceMode: AbstinenceEventMode;
  isInteractive: boolean;
  onSaveAbstinenceEvent: (eventInput: SaveEventInput) => void;
}) {
  const [cardTitle, setCardTitle] = useState(() => getAbstinenceTitle(abstinenceMode));
  const [cardMessage, setCardMessage] = useState(ABSTINENCE_CARD_DEFAULT_MESSAGE);
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, getAbstinenceTitle(abstinenceMode), SECOND_CARD_TITLE_MAX_LENGTH);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setCardTitle(getAbstinenceTitle(abstinenceMode));
    setCardMessage(ABSTINENCE_CARD_DEFAULT_MESSAGE);
    setSelectedDate(null);
    setSelectedTime(getDefaultTimeParts());
    setSaveError("");
  }, [abstinenceMode]);

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedDate, selectedTime]);

  const saveAbstinenceEvent = () => {
    if (!selectedDate) {
      setSaveError("시작한 날짜를 선택해주세요.");
      return;
    }

    if (isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 시작 시간으로 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveAbstinenceEvent({
      eventType: "abstinence",
      abstinenceMode,
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="fandom-subform">
      <div className="category-date-entry">
        <p className="time-entry-preview__prompt">
          <span>언제부터 시작했나요?</span>
        </p>
        <DateSelector
          isInteractive={isInteractive}
          selectedDate={selectedDate}
          onSelectedDateChange={(nextDate) => {
            setSelectedDate(nextDate);
            setSaveError("");
          }}
        />
        {selectedDate ? (
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setSaveError("");
            }}
          />
        ) : null}
      </div>

      {selectedDate ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="abstinence"
            countMode="up"
            title={previewTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{ABSTINENCE_CARD_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button
            className="second-result-save-button"
            type="button"
            disabled={!isInteractive}
            onClick={saveAbstinenceEvent}
          >
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function DateEntryPreview({
  isInteractive,
  onSaveLoveEvent,
}: {
  isInteractive: boolean;
  onSaveLoveEvent: (eventInput: SaveEventInput) => void;
}) {
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);

  return (
    <div className="date-entry-preview">
      <DateSelector isInteractive={isInteractive} selectedDate={selectedDate} onSelectedDateChange={setSelectedDate} />
      {selectedDate ? (
        <TimeEntryPreview isInteractive={isInteractive} selectedDate={selectedDate} onSaveLoveEvent={onSaveLoveEvent} />
      ) : null}
    </div>
  );
}

function PromiseDateEntryPreview({
  isInteractive,
  onSavePromiseEvent,
}: {
  isInteractive: boolean;
  onSavePromiseEvent: (eventInput: SaveEventInput) => void;
}) {
  const [minDate] = useState(() => getTodayParts());
  const [selectedDate, setSelectedDate] = useState<DateParts | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [isTimeConfirmed, setIsTimeConfirmed] = useState(false);
  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : "";

  useEffect(() => {
    setSelectedTime(getDefaultTimeParts());
    setIsTimeConfirmed(false);
  }, [selectedDateKey]);

  const confirmPromiseTime = () => {
    if (!selectedDate || !isFutureDateTime(selectedDate, selectedTime)) {
      window.alert("이미 지난 시간입니다.");
      setIsTimeConfirmed(false);
      return;
    }

    setIsTimeConfirmed(true);
  };

  return (
    <div className="date-entry-preview">
      <DateSelector
        isInteractive={isInteractive}
        minDate={minDate}
        selectedDate={selectedDate}
        onSelectedDateChange={setSelectedDate}
      />
      {selectedDate ? (
        <div className="time-entry-preview">
          <p className="time-entry-preview__prompt">
            <span>몇시인가요?</span>
          </p>
          <TimeSelector
            isInteractive={isInteractive}
            selectedTime={selectedTime}
            onSelectedTimeChange={(nextTime) => {
              setSelectedTime(nextTime);
              setIsTimeConfirmed(false);
            }}
          />
          {!isTimeConfirmed ? (
            <div className="time-entry-actions">
              <button
                className="time-entry-actions__button time-entry-actions__button--primary"
                type="button"
                disabled={!isInteractive}
                onClick={confirmPromiseTime}
              >
                확인
              </button>
            </div>
          ) : (
            <PromiseDetailsEntryPreview
              isInteractive={isInteractive}
              selectedDate={selectedDate}
              selectedTime={selectedTime}
              onSavePromiseEvent={onSavePromiseEvent}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

function PromiseDetailsEntryPreview({
  isInteractive,
  selectedDate,
  selectedTime,
  onSavePromiseEvent,
}: {
  isInteractive: boolean;
  selectedDate: DateParts;
  selectedTime: TimeParts;
  onSavePromiseEvent: (eventInput: SaveEventInput) => void;
}) {
  const [cardTitle, setCardTitle] = useState("");
  const [cardMessage, setCardMessage] = useState(PROMISE_CARD_DEFAULT_MESSAGE);
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const previewTitle = normalizeCardText(cardTitle, PROMISE_CARD_DEFAULT_TITLE, SECOND_CARD_TITLE_MAX_LENGTH);
  const selectedDateTimeKey = `${formatDateKey(selectedDate)}-${formatTimeDisplay(selectedTime)}`;

  useEffect(() => {
    setCardTitle("");
    setCardMessage(PROMISE_CARD_DEFAULT_MESSAGE);
    setSaveError("");
  }, [selectedDateTimeKey]);

  useEffect(() => {
    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const savePromiseEvent = () => {
    if (!isFutureDateTime(selectedDate, selectedTime)) {
      window.alert("이미 지난 시간입니다.");
      setSaveError("이미 지난 약속은 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSavePromiseEvent({
      eventType: "promise",
      title: previewTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <>
      <label className="promise-title-entry">
        <span>어떤 약속인가요?</span>
        <textarea
          value={cardTitle}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          rows={1}
          disabled={!isInteractive}
          placeholder={PROMISE_CARD_DEFAULT_TITLE}
          onChange={(event) => setCardTitle(limitCardText(event.currentTarget.value, SECOND_CARD_TITLE_MAX_LENGTH))}
        />
      </label>
      <LoveSecondCard
        cardRef={resultCardRef}
        eventType="promise"
        title={previewTitle}
        message={cardMessage}
        selectedDate={selectedDate}
        selectedTime={selectedTime}
        onTitleChange={setCardTitle}
        onMessageChange={setCardMessage}
      />
      <p className="second-result-card-help">{PROMISE_CARD_TITLE_HINT}</p>
      {saveError ? (
        <p className="second-result-save-error" role="alert">
          {saveError}
        </p>
      ) : null}
      <button
        className="second-result-save-button"
        type="button"
        disabled={!isInteractive}
        onClick={savePromiseEvent}
      >
        {SECOND_CARD_SAVE_LABEL}
      </button>
    </>
  );
}

function DateSelector({
  isInteractive,
  minDate = null,
  selectedDate,
  onSelectedDateChange,
}: {
  isInteractive: boolean;
  minDate?: DateParts | null;
  selectedDate: DateParts | null;
  onSelectedDateChange: (selectedDate: DateParts) => void;
}) {
  const [activePanel, setActivePanel] = useState<DatePickerPanel>(null);
  const [draftDate, setDraftDate] = useState<DateParts>(() => clampDatePartsToMin(getTodayParts(), minDate));
  const selectedYearOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedMonthOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedDayOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedCalendarYearOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedCalendarMonthOptionRef = useRef<HTMLButtonElement | null>(null);
  const wheelScrollTimerRefs = useRef<Record<keyof DateParts, ReturnType<typeof setTimeout> | null>>({
    year: null,
    month: null,
    day: null,
  });
  const yearOptions = minDate ? DATE_PICKER_YEARS.filter((year) => year >= minDate.year) : DATE_PICKER_YEARS;
  const monthOptions =
    minDate && draftDate.year === minDate.year
      ? DATE_PICKER_MONTHS.filter((month) => month >= minDate.month)
      : DATE_PICKER_MONTHS;
  const minDay = minDate && draftDate.year === minDate.year && draftDate.month === minDate.month ? minDate.day : 1;
  const dayOptions = Array.from(
    { length: getDaysInMonth(draftDate.year, draftDate.month) - minDay + 1 },
    (_, index) => minDay + index,
  );
  const calendarDays = buildCalendarDays(draftDate);
  const displayDate = activePanel ? draftDate : selectedDate;
  const calendarSelectedDateKey = formatDateKey(draftDate);

  useEffect(() => {
    if (activePanel !== "wheel") {
      return;
    }

    selectedYearOptionRef.current?.scrollIntoView({ block: "center" });
    selectedMonthOptionRef.current?.scrollIntoView({ block: "center" });
    selectedDayOptionRef.current?.scrollIntoView({ block: "center" });
  }, [activePanel, draftDate]);

  useEffect(() => {
    if (activePanel !== "calendar") {
      return;
    }

    selectedCalendarYearOptionRef.current?.scrollIntoView({ block: "center" });
    selectedCalendarMonthOptionRef.current?.scrollIntoView({ block: "center" });
  }, [activePanel]);

  useEffect(() => {
    return () => {
      Object.values(wheelScrollTimerRefs.current).forEach((timerId) => {
        if (timerId) {
          clearTimeout(timerId);
        }
      });
    };
  }, []);

  const openPanel = (panel: Exclude<DatePickerPanel, null>) => {
    setActivePanel((currentPanel) => {
      const nextPanel = currentPanel === panel ? null : panel;

      if (nextPanel) {
        setDraftDate(clampDatePartsToMin(selectedDate ?? getTodayParts(), minDate));
      }

      return nextPanel;
    });
  };

  const updateDraftDate = (getNextDateParts: (currentDate: DateParts) => DateParts) => {
    setDraftDate((currentDate) => {
      const normalizedDateParts = clampDatePartsToMin(normalizeDateParts(getNextDateParts(currentDate)), minDate);

      return areSameDateParts(currentDate, normalizedDateParts) ? currentDate : normalizedDateParts;
    });
  };

  const scheduleWheelSelection = (datePart: keyof DateParts, optionValues: number[], scrollTop: number) => {
    const currentTimer = wheelScrollTimerRefs.current[datePart];

    if (currentTimer) {
      clearTimeout(currentTimer);
    }

    wheelScrollTimerRefs.current[datePart] = setTimeout(() => {
      const selectedIndex = clampIndex(Math.round(scrollTop / DATE_WHEEL_OPTION_HEIGHT), optionValues.length - 1);
      const selectedValue = optionValues[selectedIndex];

      updateDraftDate((currentDate) => ({
        ...currentDate,
        [datePart]: selectedValue,
      }));
    }, DATE_WHEEL_SCROLL_DEBOUNCE_MS);
  };

  const confirmDraftDate = () => {
    onSelectedDateChange(clampDatePartsToMin(draftDate, minDate));
    setActivePanel(null);
  };

  const moveCalendarMonth = (monthOffset: number) => {
    updateDraftDate((currentDate) => shiftMonth(currentDate, monthOffset));
  };

  const selectCalendarDay = (dateParts: DateParts) => {
    const normalizedDateParts = normalizeDateParts(dateParts);

    setDraftDate(clampDatePartsToMin(normalizedDateParts, minDate));
  };

  return (
    <>
      <div className="date-entry">
        <button
          className={`date-entry__value${displayDate ? " has-value" : ""}`}
          type="button"
          disabled={!isInteractive}
          onClick={() => openPanel("wheel")}
        >
          {formatDateDisplay(displayDate)}
        </button>
        <button
          className="date-entry__calendar-button"
          type="button"
          aria-label="캘린더 열기"
          disabled={!isInteractive}
          onClick={() => openPanel("calendar")}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M7 3v3M17 3v3M4.5 9.5h15M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
          </svg>
        </button>
      </div>
      {activePanel === "wheel" ? (
        <>
          <div className="date-wheel" aria-label="날짜 스크롤 선택">
            <div
              className="date-wheel__column"
              aria-label="연도"
              onScroll={(event) => scheduleWheelSelection("year", yearOptions, event.currentTarget.scrollTop)}
            >
              {yearOptions.map((year) => (
                <button
                  className={`date-wheel__option${year === draftDate.year ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={year}
                  ref={year === draftDate.year ? selectedYearOptionRef : undefined}
                  onClick={() => updateDraftDate((currentDate) => ({ ...currentDate, year }))}
                >
                  {year}년
                </button>
              ))}
            </div>
            <div
              className="date-wheel__column"
              aria-label="월"
              onScroll={(event) => scheduleWheelSelection("month", monthOptions, event.currentTarget.scrollTop)}
            >
              {monthOptions.map((month) => (
                <button
                  className={`date-wheel__option${month === draftDate.month ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={month}
                  ref={month === draftDate.month ? selectedMonthOptionRef : undefined}
                  onClick={() => updateDraftDate((currentDate) => ({ ...currentDate, month }))}
                >
                  {month}월
                </button>
              ))}
            </div>
            <div
              className="date-wheel__column"
              aria-label="일"
              onScroll={(event) => scheduleWheelSelection("day", dayOptions, event.currentTarget.scrollTop)}
            >
              {dayOptions.map((day) => (
                <button
                  className={`date-wheel__option${day === draftDate.day ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={day}
                  ref={day === draftDate.day ? selectedDayOptionRef : undefined}
                  onClick={() => updateDraftDate((currentDate) => ({ ...currentDate, day }))}
                >
                  {day}일
                </button>
              ))}
            </div>
          </div>
          <div className="date-wheel-actions">
            <button
              className="date-wheel-actions__button date-wheel-actions__button--primary"
              type="button"
              disabled={!isInteractive}
              onClick={confirmDraftDate}
            >
              확인
            </button>
          </div>
        </>
      ) : null}
      {activePanel === "calendar" ? (
        <>
          <div className="date-calendar-pickers" aria-label="캘린더 연도와 월 스크롤 선택">
            <div
              className="date-calendar-picker"
              aria-label="캘린더 연도"
              onScroll={(event) => scheduleWheelSelection("year", yearOptions, event.currentTarget.scrollTop)}
            >
              {yearOptions.map((year) => (
                <button
                  className={`date-calendar-picker__option${year === draftDate.year ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={year}
                  ref={year === draftDate.year ? selectedCalendarYearOptionRef : undefined}
                  onClick={() => updateDraftDate((currentDate) => ({ ...currentDate, year }))}
                >
                  {year}년
                </button>
              ))}
            </div>
            <div
              className="date-calendar-picker"
              aria-label="캘린더 월"
              onScroll={(event) => scheduleWheelSelection("month", monthOptions, event.currentTarget.scrollTop)}
            >
              {monthOptions.map((month) => (
                <button
                  className={`date-calendar-picker__option${month === draftDate.month ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={month}
                  ref={month === draftDate.month ? selectedCalendarMonthOptionRef : undefined}
                  onClick={() => updateDraftDate((currentDate) => ({ ...currentDate, month }))}
                >
                  {month}월
                </button>
              ))}
            </div>
          </div>

          <div className="date-calendar" aria-label="캘린더 날짜 선택">
            <div className="date-calendar__header">
              <button
                className="date-calendar__nav"
                type="button"
                disabled={!isInteractive}
                onClick={() => moveCalendarMonth(-1)}
              >
                &lt;
              </button>
              <p className="date-calendar__month">
                {draftDate.year}년 {draftDate.month}월
              </p>
              <button
                className="date-calendar__nav"
                type="button"
                disabled={!isInteractive}
                onClick={() => moveCalendarMonth(1)}
              >
                &gt;
              </button>
            </div>
            <div className="date-calendar__weekdays" aria-hidden="true">
              {WEEKDAY_LABELS.map((weekdayLabel) => (
                <span key={weekdayLabel}>{weekdayLabel}</span>
              ))}
            </div>
            <div className="date-calendar__days">
              {calendarDays.map((calendarDay) => {
                const isSelected = calendarSelectedDateKey === calendarDay.key;

                return (
                  <button
                    className={`date-calendar__day${isSelected ? " is-selected" : ""}`}
                    type="button"
                    disabled={
                      !isInteractive ||
                      !calendarDay.isCurrentMonth ||
                      (minDate ? isDateBefore(calendarDay.dateParts, minDate) : false)
                    }
                    key={calendarDay.key}
                    onClick={() => selectCalendarDay(calendarDay.dateParts)}
                  >
                    {calendarDay.dayNumber}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="date-wheel-actions">
            <button
              className="date-wheel-actions__button date-wheel-actions__button--primary"
              type="button"
              disabled={!isInteractive}
              onClick={confirmDraftDate}
            >
              확인
            </button>
          </div>
        </>
      ) : null}
    </>
  );
}

function TimeEntryPreview({
  isInteractive,
  selectedDate,
  onSaveLoveEvent,
}: {
  isInteractive: boolean;
  selectedDate: DateParts;
  onSaveLoveEvent: (eventInput: SaveEventInput) => void;
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [draftTime, setDraftTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [selectedTime, setSelectedTime] = useState<TimeParts>(() => getDefaultTimeParts());
  const [isTimeConfirmed, setIsTimeConfirmed] = useState(false);
  const [cardTitle, setCardTitle] = useState(SECOND_CARD_DEFAULT_TITLE);
  const [cardMessage, setCardMessage] = useState(SECOND_CARD_DEFAULT_MESSAGE);
  const [saveError, setSaveError] = useState("");
  const resultCardRef = useRef<HTMLDivElement>(null);
  const selectedHourOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedMinuteOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedSecondOptionRef = useRef<HTMLButtonElement | null>(null);
  const timeScrollTimerRefs = useRef<Record<keyof TimeParts, ReturnType<typeof setTimeout> | null>>({
    hour: null,
    minute: null,
    second: null,
  });
  const displayTime = isPickerOpen ? draftTime : selectedTime;
  const selectedDateKey = formatDateKey(selectedDate);

  useEffect(() => {
    setIsPickerOpen(false);
    setIsTimeConfirmed(false);
    setDraftTime(getDefaultTimeParts());
    setSelectedTime(getDefaultTimeParts());
    setCardTitle(SECOND_CARD_DEFAULT_TITLE);
    setCardMessage(SECOND_CARD_DEFAULT_MESSAGE);
    setSaveError("");
  }, [selectedDateKey]);

  useEffect(() => {
    if (!isPickerOpen) {
      return;
    }

    selectedHourOptionRef.current?.scrollIntoView({ block: "center" });
    selectedMinuteOptionRef.current?.scrollIntoView({ block: "center" });
    selectedSecondOptionRef.current?.scrollIntoView({ block: "center" });
  }, [isPickerOpen]);

  useEffect(() => {
    return () => {
      Object.values(timeScrollTimerRefs.current).forEach((timerId) => {
        if (timerId) {
          clearTimeout(timerId);
        }
      });
    };
  }, []);

  useEffect(() => {
    if (!isTimeConfirmed) {
      return;
    }

    resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [isTimeConfirmed, selectedTime]);

  const openTimePicker = () => {
    setDraftTime(selectedTime);
    setIsTimeConfirmed(false);
    setSaveError("");
    setIsPickerOpen((currentValue) => !currentValue);
  };

  const updateDraftTime = (timePart: keyof TimeParts, value: number) => {
    setDraftTime((currentTime) => ({
      ...currentTime,
      [timePart]: value,
    }));
    setIsTimeConfirmed(false);
  };

  const scheduleTimeSelection = (timePart: keyof TimeParts, optionValues: number[], scrollTop: number) => {
    const currentTimer = timeScrollTimerRefs.current[timePart];

    if (currentTimer) {
      clearTimeout(currentTimer);
    }

    timeScrollTimerRefs.current[timePart] = setTimeout(() => {
      const selectedIndex = clampIndex(Math.round(scrollTop / DATE_WHEEL_OPTION_HEIGHT), optionValues.length - 1);

      updateDraftTime(timePart, optionValues[selectedIndex]);
    }, DATE_WHEEL_SCROLL_DEBOUNCE_MS);
  };

  const confirmTime = () => {
    setSelectedTime(draftTime);
    setIsTimeConfirmed(true);
    setSaveError("");
    setIsPickerOpen(false);
  };

  const confirmCurrentTime = () => {
    setIsTimeConfirmed(true);
    setSaveError("");
  };

  const saveLoveEvent = () => {
    if (isFutureDateTime(selectedDate, selectedTime)) {
      setSaveError("아직 오지 않은 시간은 함께한 시간으로 저장할 수 없어요.");
      return;
    }

    setSaveError("");
    onSaveLoveEvent({
      eventType: "love",
      title: cardTitle,
      message: cardMessage,
      selectedDate,
      selectedTime,
    });
  };

  return (
    <div className="time-entry-preview">
      <p className="time-entry-preview__prompt">
        <span>시간은 정확하지 않아도 괜찮아요.</span>
        <span>서로의 기억을 더듬어봐요.</span>
      </p>
      <button
        className="time-entry-value"
        type="button"
        disabled={!isInteractive}
        onClick={openTimePicker}
      >
        {formatTimeDisplay(displayTime)}
      </button>
      {isPickerOpen ? (
        <>
          <div className="time-wheel" aria-label="시간 스크롤 선택">
            <div
              className="time-wheel__column"
              aria-label="시"
              onScroll={(event) => scheduleTimeSelection("hour", TIME_PICKER_HOURS, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_HOURS.map((hour) => (
                <button
                  className={`time-wheel__option${hour === draftTime.hour ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={hour}
                  ref={hour === draftTime.hour ? selectedHourOptionRef : undefined}
                  onClick={() => updateDraftTime("hour", hour)}
                >
                  {hour}시
                </button>
              ))}
            </div>
            <div
              className="time-wheel__column"
              aria-label="분"
              onScroll={(event) => scheduleTimeSelection("minute", TIME_PICKER_MINUTES, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_MINUTES.map((minute) => (
                <button
                  className={`time-wheel__option${minute === draftTime.minute ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={minute}
                  ref={minute === draftTime.minute ? selectedMinuteOptionRef : undefined}
                  onClick={() => updateDraftTime("minute", minute)}
                >
                  {minute}분
                </button>
              ))}
            </div>
            <div
              className="time-wheel__column"
              aria-label="초"
              onScroll={(event) => scheduleTimeSelection("second", TIME_PICKER_SECONDS, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_SECONDS.map((second) => (
                <button
                  className={`time-wheel__option${second === draftTime.second ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={second}
                  ref={second === draftTime.second ? selectedSecondOptionRef : undefined}
                  onClick={() => updateDraftTime("second", second)}
                >
                  {second}초
                </button>
              ))}
            </div>
          </div>
          <div className="time-entry-actions">
            <button
              className="time-entry-actions__button time-entry-actions__button--primary"
              type="button"
              disabled={!isInteractive}
              onClick={confirmTime}
            >
              확인
            </button>
          </div>
        </>
      ) : !isTimeConfirmed ? (
        <div className="time-entry-actions">
          <button
            className="time-entry-actions__button time-entry-actions__button--primary"
            type="button"
            disabled={!isInteractive}
            onClick={confirmCurrentTime}
          >
            확인
          </button>
        </div>
      ) : null}
      {isTimeConfirmed ? (
        <>
          <LoveSecondCard
            cardRef={resultCardRef}
            eventType="love"
            title={cardTitle}
            message={cardMessage}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onTitleChange={setCardTitle}
            onMessageChange={setCardMessage}
          />
          <p className="second-result-card-help">{SECOND_CARD_TITLE_HINT}</p>
          {saveError ? (
            <p className="second-result-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <button
            className="second-result-save-button"
            type="button"
            disabled={!isInteractive}
            onClick={saveLoveEvent}
          >
            {SECOND_CARD_SAVE_LABEL}
          </button>
        </>
      ) : null}
    </div>
  );
}

function TimeSelector({
  isInteractive,
  selectedTime,
  onSelectedTimeChange,
}: {
  isInteractive: boolean;
  selectedTime: TimeParts;
  onSelectedTimeChange: (timeParts: TimeParts) => void;
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [draftTime, setDraftTime] = useState<TimeParts>(selectedTime);
  const selectedHourOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedMinuteOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedSecondOptionRef = useRef<HTMLButtonElement | null>(null);
  const timeScrollTimerRefs = useRef<Record<keyof TimeParts, ReturnType<typeof setTimeout> | null>>({
    hour: null,
    minute: null,
    second: null,
  });

  useEffect(() => {
    setDraftTime(selectedTime);
  }, [selectedTime]);

  useEffect(() => {
    if (!isPickerOpen) {
      return;
    }

    selectedHourOptionRef.current?.scrollIntoView({ block: "center" });
    selectedMinuteOptionRef.current?.scrollIntoView({ block: "center" });
    selectedSecondOptionRef.current?.scrollIntoView({ block: "center" });
  }, [isPickerOpen]);

  useEffect(() => {
    return () => {
      Object.values(timeScrollTimerRefs.current).forEach((timerId) => {
        if (timerId) {
          clearTimeout(timerId);
        }
      });
    };
  }, []);

  const updateDraftTime = (timePart: keyof TimeParts, value: number) => {
    setDraftTime((currentTime) => ({
      ...currentTime,
      [timePart]: value,
    }));
  };

  const scheduleTimeSelection = (timePart: keyof TimeParts, optionValues: number[], scrollTop: number) => {
    const currentTimer = timeScrollTimerRefs.current[timePart];

    if (currentTimer) {
      clearTimeout(currentTimer);
    }

    timeScrollTimerRefs.current[timePart] = setTimeout(() => {
      const selectedIndex = clampIndex(Math.round(scrollTop / DATE_WHEEL_OPTION_HEIGHT), optionValues.length - 1);

      updateDraftTime(timePart, optionValues[selectedIndex]);
    }, DATE_WHEEL_SCROLL_DEBOUNCE_MS);
  };

  const confirmTime = () => {
    onSelectedTimeChange(draftTime);
    setIsPickerOpen(false);
  };

  return (
    <div className="time-selector">
      <button
        className="time-entry-value"
        type="button"
        disabled={!isInteractive}
        onClick={() => {
          setDraftTime(selectedTime);
          setIsPickerOpen((currentValue) => !currentValue);
        }}
      >
        {formatTimeDisplay(isPickerOpen ? draftTime : selectedTime)}
      </button>
      {isPickerOpen ? (
        <>
          <div className="time-wheel" aria-label="시간 스크롤 선택">
            <div
              className="time-wheel__column"
              aria-label="시"
              onScroll={(event) => scheduleTimeSelection("hour", TIME_PICKER_HOURS, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_HOURS.map((hour) => (
                <button
                  className={`time-wheel__option${hour === draftTime.hour ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={hour}
                  ref={hour === draftTime.hour ? selectedHourOptionRef : undefined}
                  onClick={() => updateDraftTime("hour", hour)}
                >
                  {hour}시
                </button>
              ))}
            </div>
            <div
              className="time-wheel__column"
              aria-label="분"
              onScroll={(event) => scheduleTimeSelection("minute", TIME_PICKER_MINUTES, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_MINUTES.map((minute) => (
                <button
                  className={`time-wheel__option${minute === draftTime.minute ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={minute}
                  ref={minute === draftTime.minute ? selectedMinuteOptionRef : undefined}
                  onClick={() => updateDraftTime("minute", minute)}
                >
                  {minute}분
                </button>
              ))}
            </div>
            <div
              className="time-wheel__column"
              aria-label="초"
              onScroll={(event) => scheduleTimeSelection("second", TIME_PICKER_SECONDS, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_SECONDS.map((second) => (
                <button
                  className={`time-wheel__option${second === draftTime.second ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={second}
                  ref={second === draftTime.second ? selectedSecondOptionRef : undefined}
                  onClick={() => updateDraftTime("second", second)}
                >
                  {second}초
                </button>
              ))}
            </div>
          </div>
          <div className="time-entry-actions">
            <button
              className="time-entry-actions__button time-entry-actions__button--primary"
              type="button"
              disabled={!isInteractive}
              onClick={confirmTime}
            >
              확인
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function DailySleepTimeSelector({
  isInteractive,
  selectedDayOffset,
  selectedTime,
  onSelectedSleepTimeChange,
}: {
  isInteractive: boolean;
  selectedDayOffset: DailySleepDayOffset;
  selectedTime: TimeParts;
  onSelectedSleepTimeChange: (timeParts: TimeParts, dayOffset: DailySleepDayOffset) => void;
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [draftTime, setDraftTime] = useState<TimeParts>(selectedTime);
  const [draftDayOffset, setDraftDayOffset] = useState<DailySleepDayOffset>(selectedDayOffset);
  const selectedExtendedHourOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedMinuteOptionRef = useRef<HTMLButtonElement | null>(null);
  const selectedSecondOptionRef = useRef<HTMLButtonElement | null>(null);
  const timeScrollTimerRefs = useRef<Record<keyof TimeParts, ReturnType<typeof setTimeout> | null>>({
    hour: null,
    minute: null,
    second: null,
  });
  const draftExtendedHour = getExtendedHourFromDailyTime(draftTime, draftDayOffset);

  useEffect(() => {
    setDraftTime(selectedTime);
    setDraftDayOffset(selectedDayOffset);
  }, [selectedDayOffset, selectedTime]);

  useEffect(() => {
    if (!isPickerOpen) {
      return;
    }

    selectedExtendedHourOptionRef.current?.scrollIntoView({ block: "center" });
    selectedMinuteOptionRef.current?.scrollIntoView({ block: "center" });
    selectedSecondOptionRef.current?.scrollIntoView({ block: "center" });
  }, [isPickerOpen]);

  useEffect(() => {
    return () => {
      Object.values(timeScrollTimerRefs.current).forEach((timerId) => {
        if (timerId) {
          clearTimeout(timerId);
        }
      });
    };
  }, []);

  const updateDraftHour = (extendedHour: number) => {
    const nextTime = getDailyTimeFromExtendedHour(extendedHour);

    setDraftTime((currentTime) => ({
      ...currentTime,
      hour: nextTime.hour,
    }));
    setDraftDayOffset(nextTime.dayOffset);
  };

  const updateDraftTime = (timePart: keyof TimeParts, value: number) => {
    if (timePart === "hour") {
      updateDraftHour(value);
      return;
    }

    setDraftTime((currentTime) => ({
      ...currentTime,
      [timePart]: value,
    }));
  };

  const scheduleTimeSelection = (timePart: keyof TimeParts, optionValues: number[], scrollTop: number) => {
    const currentTimer = timeScrollTimerRefs.current[timePart];

    if (currentTimer) {
      clearTimeout(currentTimer);
    }

    timeScrollTimerRefs.current[timePart] = setTimeout(() => {
      const selectedIndex = clampIndex(Math.round(scrollTop / DATE_WHEEL_OPTION_HEIGHT), optionValues.length - 1);

      updateDraftTime(timePart, optionValues[selectedIndex]);
    }, DATE_WHEEL_SCROLL_DEBOUNCE_MS);
  };

  const confirmTime = () => {
    onSelectedSleepTimeChange(draftTime, draftDayOffset);
    setIsPickerOpen(false);
  };

  return (
    <div className="time-selector daily-sleep-time-selector">
      <button
        className="time-entry-value"
        type="button"
        disabled={!isInteractive}
        onClick={() => {
          setDraftTime(selectedTime);
          setDraftDayOffset(selectedDayOffset);
          setIsPickerOpen((currentValue) => !currentValue);
        }}
      >
        {formatDailyBoundaryTime(isPickerOpen ? draftTime : selectedTime, isPickerOpen ? draftDayOffset : selectedDayOffset)}
      </button>
      {isPickerOpen ? (
        <>
          <div className="time-wheel" aria-label="취침 시간 스크롤 선택">
            <div
              className="time-wheel__column"
              aria-label="시"
              onScroll={(event) => scheduleTimeSelection("hour", DAILY_SLEEP_PICKER_HOURS, event.currentTarget.scrollTop)}
            >
              {DAILY_SLEEP_PICKER_HOURS.map((extendedHour) => (
                <button
                  className={`time-wheel__option${extendedHour === draftExtendedHour ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={extendedHour}
                  ref={extendedHour === draftExtendedHour ? selectedExtendedHourOptionRef : undefined}
                  onClick={() => updateDraftHour(extendedHour)}
                >
                  {formatDailyHourOption(extendedHour)}
                </button>
              ))}
            </div>
            <div
              className="time-wheel__column"
              aria-label="분"
              onScroll={(event) => scheduleTimeSelection("minute", TIME_PICKER_MINUTES, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_MINUTES.map((minute) => (
                <button
                  className={`time-wheel__option${minute === draftTime.minute ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={minute}
                  ref={minute === draftTime.minute ? selectedMinuteOptionRef : undefined}
                  onClick={() => updateDraftTime("minute", minute)}
                >
                  {minute}분
                </button>
              ))}
            </div>
            <div
              className="time-wheel__column"
              aria-label="초"
              onScroll={(event) => scheduleTimeSelection("second", TIME_PICKER_SECONDS, event.currentTarget.scrollTop)}
            >
              {TIME_PICKER_SECONDS.map((second) => (
                <button
                  className={`time-wheel__option${second === draftTime.second ? " is-selected" : ""}`}
                  type="button"
                  disabled={!isInteractive}
                  key={second}
                  ref={second === draftTime.second ? selectedSecondOptionRef : undefined}
                  onClick={() => updateDraftTime("second", second)}
                >
                  {second}초
                </button>
              ))}
            </div>
          </div>
          <div className="time-entry-actions">
            <button
              className="time-entry-actions__button time-entry-actions__button--primary"
              type="button"
              disabled={!isInteractive}
              onClick={confirmTime}
            >
              확인
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function LoveSecondCard({
  cardRef,
  eventType,
  countMode,
  dailySleepDayOffset,
  dailySleepTime,
  title,
  message,
  selectedDate,
  selectedTime,
  onTitleChange,
  onMessageChange,
}: {
  cardRef: RefObject<HTMLDivElement>;
  eventType: SavedEvent["eventType"];
  countMode?: SavedEventCountMode;
  dailySleepDayOffset?: DailySleepDayOffset;
  dailySleepTime?: TimeParts;
  title: string;
  message: string;
  selectedDate: DateParts;
  selectedTime: TimeParts;
  onTitleChange: (title: string) => void;
  onMessageChange: (message: string) => void;
}) {
  const [nowDateTime, setNowDateTime] = useState(() => new Date());
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingMessage, setIsEditingMessage] = useState(false);
  const cardDisplay = getSecondCardDisplay(
    eventType,
    selectedDate,
    selectedTime,
    nowDateTime,
    countMode,
    eventType === "daily" && dailySleepTime
      ? {
          sleepDayOffset: dailySleepDayOffset ?? 0,
          sleepTime: dailySleepTime,
        }
      : undefined,
  );
  const textDefaults = getEventTextDefaults(eventType);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowDateTime(new Date());
    }, SECOND_CARD_TICK_MS);

    return () => window.clearInterval(timerId);
  }, []);

  const saveMessage = (nextMessage: string) => {
    onMessageChange(normalizeCardText(nextMessage, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH));
    setIsEditingMessage(false);
  };

  const saveTitle = (nextTitle: string) => {
    onTitleChange(normalizeCardText(nextTitle, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH));
    setIsEditingTitle(false);
  };

  return (
    <div className="second-result-card" ref={cardRef}>
      {isEditingTitle ? (
        <textarea
          className="second-result-card__title-input"
          defaultValue={title}
          maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
          aria-label="카드 제목 수정"
          autoFocus
          rows={2}
          onChange={(event) => limitTextAreaValue(event.currentTarget, SECOND_CARD_TITLE_MAX_LENGTH)}
          onBlur={(event) => saveTitle(event.currentTarget.value)}
        />
      ) : (
        <button
          className="second-result-card__eyebrow"
          type="button"
          aria-label="카드 제목 수정"
          onClick={() => setIsEditingTitle(true)}
        >
          {title}
        </button>
      )}
      <SecondCardSecondsText className="second-result-card__seconds" cardDisplay={cardDisplay} />
      <p className="second-result-card__day-count">{cardDisplay.dayLabel}</p>
      {isEditingMessage ? (
        <textarea
          className="second-result-card__message-input"
          defaultValue={message}
          maxLength={SECOND_CARD_MESSAGE_MAX_LENGTH}
          aria-label="카드 문구 수정"
          rows={2}
          onChange={(event) => limitTextAreaValue(event.currentTarget, SECOND_CARD_MESSAGE_MAX_LENGTH)}
          onBlur={(event) => saveMessage(event.currentTarget.value)}
        />
      ) : (
        <button
          className="second-result-card__message"
          type="button"
          aria-label="카드 문구 수정"
          onClick={() => setIsEditingMessage(true)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 6v6l4 2M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
          </svg>
          <span>{message}</span>
        </button>
      )}
    </div>
  );
}

function HomeCardList({
  events,
  isInteractive,
  onDelete,
  onOpen,
  onReorder,
}: {
  events: SavedEvent[];
  isInteractive: boolean;
  onDelete: (eventId: string) => void;
  onOpen: (eventId: string) => void;
  onReorder: (eventId: string, nextIndex: number) => void;
}) {
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);
  const [dragOverlay, setDragOverlay] = useState<{
    height: number;
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const itemRefs = useRef(new Map<string, HTMLElement>());
  const longPressTimerRef = useRef<number | null>(null);
  const draggingEventIdRef = useRef<string | null>(null);
  const eventsRef = useRef(events);
  const previousItemRectsRef = useRef<Map<string, DOMRect> | null>(null);
  const activePointerRef = useRef<{
    eventId: string;
    itemHeight: number;
    pointerId: number;
    pressOffsetY: number;
    startY: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const reorderOverlapThreshold = 0.4;

  eventsRef.current = events;

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const registerItem = (eventId: string) => (element: HTMLElement | null) => {
    if (element) {
      itemRefs.current.set(eventId, element);
      return;
    }

    itemRefs.current.delete(eventId);
  };

  const captureItemRects = () => {
    const itemRects = new Map<string, DOMRect>();

    eventsRef.current.forEach((event) => {
      const element = itemRefs.current.get(event.id);

      if (element) {
        itemRects.set(event.id, element.getBoundingClientRect());
      }
    });

    return itemRects;
  };

  useLayoutEffect(() => {
    const previousItemRects = previousItemRectsRef.current;

    if (!previousItemRects) {
      return;
    }

    previousItemRectsRef.current = null;

    itemRefs.current.forEach((element, eventId) => {
      if (eventId === draggingEventIdRef.current) {
        return;
      }

      const previousRect = previousItemRects.get(eventId);

      if (!previousRect) {
        return;
      }

      const nextRect = element.getBoundingClientRect();
      const translateY = previousRect.top - nextRect.top;

      if (Math.abs(translateY) < 1) {
        return;
      }

      element.getAnimations().forEach((animation) => animation.cancel());
      element.animate([{ transform: `translateY(${translateY}px)` }, { transform: "translateY(0)" }], {
        duration: 150,
        easing: "cubic-bezier(0.2, 0, 0, 1)",
      });
    });
  }, [events]);

  const getThresholdReorderIndex = (eventId: string, pointerY: number) => {
    const currentEvents = eventsRef.current;
    const currentIndex = currentEvents.findIndex((event) => event.id === eventId);
    const activePointer = activePointerRef.current;

    if (currentIndex < 0 || !activePointer) {
      return currentIndex;
    }

    const draggedBottom = pointerY - activePointer.pressOffsetY + activePointer.itemHeight;
    let nextIndex = 0;

    currentEvents.forEach((event) => {
      if (event.id === eventId) {
        return;
      }

      const targetRect = itemRefs.current.get(event.id)?.getBoundingClientRect();

      if (!targetRect) {
        return;
      }

      if (draggedBottom >= targetRect.top + targetRect.height * reorderOverlapThreshold) {
        nextIndex += 1;
      }
    });

    return nextIndex;
  };

  const moveDraggedCard = useCallback(
    (pointerY: number) => {
      const activePointer = activePointerRef.current;
      const activeDraggingEventId = draggingEventIdRef.current;

      if (!activePointer || !activeDraggingEventId) {
        return;
      }

      setDragOverlay((currentOverlay) =>
        currentOverlay
          ? {
              ...currentOverlay,
              top: pointerY - activePointer.pressOffsetY,
            }
          : currentOverlay,
      );

      const currentIndex = eventsRef.current.findIndex((event) => event.id === activeDraggingEventId);
      const nextIndex = getThresholdReorderIndex(activeDraggingEventId, pointerY);

      if (nextIndex >= 0 && currentIndex >= 0 && nextIndex !== currentIndex) {
        previousItemRectsRef.current = captureItemRects();
        onReorder(activeDraggingEventId, nextIndex);
      }
    },
    [onReorder],
  );

  const finishLongPress = useCallback((pointerId: number | null = null) => {
    const activePointer = activePointerRef.current;

    if (pointerId !== null && activePointer && activePointer.pointerId !== pointerId) {
      return;
    }

    clearLongPressTimer();
    activePointerRef.current = null;
    draggingEventIdRef.current = null;
    setDragOverlay(null);
    setDraggingEventId(null);
  }, []);

  useEffect(() => {
    if (!draggingEventId) {
      return;
    }

    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    const preventDragScroll = (event: TouchEvent) => event.preventDefault();
    const handleGlobalPointerMove = (pointerEvent: PointerEvent) => {
      const activePointer = activePointerRef.current;

      if (!activePointer || activePointer.pointerId !== pointerEvent.pointerId) {
        return;
      }

      pointerEvent.preventDefault();
      moveDraggedCard(pointerEvent.clientY);
    };
    const handleGlobalPointerEnd = (pointerEvent: PointerEvent) => {
      finishLongPress(pointerEvent.pointerId);
    };

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("pointermove", handleGlobalPointerMove, { passive: false });
    window.addEventListener("pointerup", handleGlobalPointerEnd);
    window.addEventListener("pointercancel", handleGlobalPointerEnd);
    document.addEventListener("touchmove", preventDragScroll, { passive: false });

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
      window.removeEventListener("pointermove", handleGlobalPointerMove);
      window.removeEventListener("pointerup", handleGlobalPointerEnd);
      window.removeEventListener("pointercancel", handleGlobalPointerEnd);
      document.removeEventListener("touchmove", preventDragScroll);
    };
  }, [draggingEventId, finishLongPress, moveDraggedCard]);

  const startLongPress = (eventId: string, pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isInteractive || pointerEvent.button !== 0) {
      return;
    }

    clearLongPressTimer();
    const cardRect = pointerEvent.currentTarget.getBoundingClientRect();

    activePointerRef.current = {
      eventId,
      itemHeight: cardRect.height,
      pointerId: pointerEvent.pointerId,
      pressOffsetY: pointerEvent.clientY - cardRect.top,
      startY: pointerEvent.clientY,
    };
    pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
    longPressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = true;
      draggingEventIdRef.current = eventId;
      setDragOverlay({
        height: cardRect.height,
        left: cardRect.left,
        top: cardRect.top,
        width: cardRect.width,
      });
      setDraggingEventId(eventId);
      longPressTimerRef.current = null;
    }, 420);
  };

  const moveLongPressedCard = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    const activePointer = activePointerRef.current;

    if (!activePointer || activePointer.pointerId !== pointerEvent.pointerId) {
      return;
    }

    const activeDraggingEventId = draggingEventIdRef.current;

    if (!activeDraggingEventId) {
      if (Math.abs(pointerEvent.clientY - activePointer.startY) > 10) {
        clearLongPressTimer();
      }

      return;
    }

    pointerEvent.preventDefault();
    moveDraggedCard(pointerEvent.clientY);
  };

  const stopLongPress = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    finishLongPress(pointerEvent.pointerId);
  };

  const openCard = (eventId: string) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    onOpen(eventId);
  };

  return (
    <div className={`home-card-list${draggingEventId ? " is-reordering" : ""}`}>
      {events.map((event) => (
        <SavedLoveCardWidget
          event={event}
          dragOverlay={draggingEventId === event.id ? dragOverlay : null}
          isDragging={draggingEventId === event.id}
          isInteractive={isInteractive}
          key={event.id}
          refCallback={registerItem(event.id)}
          onDelete={onDelete}
          onOpen={openCard}
          onPointerCancel={stopLongPress}
          onPointerDown={startLongPress}
          onPointerMove={moveLongPressedCard}
          onPointerUp={stopLongPress}
        />
      ))}
    </div>
  );
}

function SavedLoveCardWidget({
  dragOverlay,
  event,
  isDragging,
  isInteractive,
  onDelete,
  onOpen,
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  refCallback,
}: {
  dragOverlay: {
    height: number;
    left: number;
    top: number;
    width: number;
  } | null;
  event: SavedEvent;
  isDragging: boolean;
  isInteractive: boolean;
  onDelete: (eventId: string) => void;
  onOpen: (eventId: string) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerDown: (eventId: string, event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  refCallback: RefCallback<HTMLElement>;
}) {
  const [nowDateTime, setNowDateTime] = useState(() => new Date());
  const cardDisplay = getSecondCardDisplayForEvent(event, nowDateTime);
  const shouldShowDeleteShortcut = isInteractive && isCompletedCountdownCard(event, cardDisplay);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowDateTime(new Date());
    }, SECOND_CARD_TICK_MS);

    return () => window.clearInterval(timerId);
  }, []);

  return (
    <article
      className={`home-card-widget-frame${isDragging ? " is-dragging" : ""}`}
      ref={refCallback}
      style={
        isDragging && dragOverlay
          ? ({
              "--home-card-drag-height": `${dragOverlay.height}px`,
              "--home-card-drag-left": `${dragOverlay.left}px`,
              "--home-card-drag-top": `${dragOverlay.top}px`,
              "--home-card-drag-width": `${dragOverlay.width}px`,
            } as CSSProperties)
          : undefined
      }
    >
      <button
        className={`home-card-widget${event.backgroundPhoto ? " has-background-photo" : ""}${
          isDragging ? " is-dragging" : ""
        }`}
        type="button"
        aria-label={`${event.title} 카드`}
        aria-grabbed={isDragging}
        tabIndex={isInteractive ? 0 : -1}
        disabled={!isInteractive}
        style={getLoveCardHomeWidgetStyle(event)}
        onClick={() => onOpen(event.id)}
        onPointerCancel={onPointerCancel}
        onPointerDown={(pointerEvent) => onPointerDown(event.id, pointerEvent)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        {event.backgroundPhoto ? <CardBackgroundPhotoLayer photo={event.backgroundPhoto} /> : null}
        <span className="home-card-widget__text">
          <span className="home-card-widget__title">{event.title}</span>
          <SecondCardSecondsText className="home-card-widget__seconds" cardDisplay={cardDisplay} element="span" />
          <span className="home-card-widget__day-count">{cardDisplay.dayLabel}</span>
          <span className="home-card-widget__message">{event.message}</span>
        </span>
      </button>
      {shouldShowDeleteShortcut ? <HomeCardDeleteShortcut eventId={event.id} onDelete={onDelete} /> : null}
    </article>
  );
}

function HomeCardDeleteShortcut({ eventId, onDelete }: { eventId: string; onDelete: (eventId: string) => void }) {
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const deleteShortcutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDeleteConfirmOpen) {
      return;
    }

    const closeConfirm = () => setIsDeleteConfirmOpen(false);

    const handlePointerDown = (pointerEvent: PointerEvent) => {
      const targetNode = pointerEvent.target;

      if (!(targetNode instanceof Node) || deleteShortcutRef.current?.contains(targetNode)) {
        return;
      }

      closeConfirm();
    };

    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === "Escape") {
        closeConfirm();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDeleteConfirmOpen]);

  return (
    <div className="home-card-delete-shortcut" ref={deleteShortcutRef}>
      <button
        className="home-card-delete-shortcut__trigger"
        type="button"
        aria-label="완료된 카드 삭제"
        aria-expanded={isDeleteConfirmOpen}
        onClick={() => setIsDeleteConfirmOpen((currentValue) => !currentValue)}
      >
        <span aria-hidden="true">x</span>
      </button>
      {isDeleteConfirmOpen ? (
        <div className="detail-card-menu__confirm home-card-delete-shortcut__confirm" aria-label="삭제 확인">
          <p>정말 삭제하시겠습니까</p>
          <div>
            <button type="button" onClick={() => setIsDeleteConfirmOpen(false)}>
              취소
            </button>
            <button type="button" onClick={() => onDelete(eventId)}>
              삭제
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EmptyHomeCard({
  isInteractive,
  onCreate,
}: {
  isInteractive: boolean;
  onCreate: () => void;
}) {
  return (
    <button
      className="home-empty-card"
      type="button"
      aria-label="어떤 시간을 기억할까요?"
      disabled={!isInteractive}
      tabIndex={isInteractive ? 0 : -1}
      onClick={onCreate}
    >
      <span className="home-empty-card__plus" aria-hidden="true">
        +
      </span>
      <span className="home-empty-card__label">어떤 시간을 기억할까요?</span>
    </button>
  );
}

function AddActionModal({
  anchor,
  mode,
  shareCodeDraft,
  shareCodeError,
  onClose,
  onCreate,
  onImportShareCode,
  onModeChange,
  onShareCodeChange,
}: {
  anchor: AddActionModalAnchor;
  mode: AddActionModalMode;
  shareCodeDraft: string;
  shareCodeError: string;
  onClose: () => void;
  onCreate: () => void;
  onImportShareCode: () => void;
  onModeChange: (mode: AddActionModalMode) => void;
  onShareCodeChange: (value: string) => void;
}) {
  return (
    <div
      className={`add-action-overlay add-action-overlay--${anchor}`}
      role="dialog"
      aria-modal="true"
      aria-label="디데이 추가 방법 선택"
      onClick={onClose}
    >
      <div className={`add-action-dialog add-action-dialog--${mode}`} onClick={(event) => event.stopPropagation()}>
        {mode === "choice" ? (
          <>
            <button className="add-action-dialog__primary" type="button" onClick={onCreate}>
              새 디데이 추가
            </button>
            <button className="add-action-dialog__secondary" type="button" onClick={() => onModeChange("shareCode")}>
              공유코드 입력
            </button>
            <button className="add-action-dialog__quiet" type="button" onClick={onClose}>
              닫기
            </button>
          </>
        ) : (
          <>
            <textarea
              className="add-action-dialog__textarea"
              aria-label="공유코드"
              value={shareCodeDraft}
              rows={4}
              onChange={(event) => onShareCodeChange(event.currentTarget.value)}
            />
            <p className="add-action-dialog__hint">공유코드는 사진을 제외한 카드 설정을 불러와요.</p>
            {shareCodeError ? (
              <p className="add-action-dialog__error" role="alert">
                {shareCodeError}
              </p>
            ) : null}
            <button className="add-action-dialog__primary" type="button" onClick={onImportShareCode}>
              불러오기
            </button>
            <button className="add-action-dialog__secondary" type="button" onClick={() => onModeChange("choice")}>
              이전
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function AppliedLoveCardPreview({ event }: { event: SavedEvent }) {
  const [nowDateTime, setNowDateTime] = useState(() => new Date());
  const cardDisplay = getSecondCardDisplayForEvent(event, nowDateTime);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowDateTime(new Date());
    }, SECOND_CARD_TICK_MS);

    return () => window.clearInterval(timerId);
  }, []);

  return (
    <div
      className={`background-photo-entry-card${event.backgroundPhoto ? " has-background-photo" : ""}`}
      aria-label="적용된 카드 미리보기"
      style={getLoveCardPresentationStyle(event)}
    >
      {event.backgroundPhoto ? <CardBackgroundPhotoLayer photo={event.backgroundPhoto} /> : null}
      <div className="background-photo-entry-card__text">
        <p className="background-photo-entry-card__title">{event.title}</p>
        <SecondCardSecondsText className="background-photo-entry-card__seconds" cardDisplay={cardDisplay} />
        <p className="background-photo-entry-card__day-count">{cardDisplay.dayLabel}</p>
        <p className="background-photo-entry-card__message">{event.message}</p>
      </div>
    </div>
  );
}

function ThumbOnlySlider({
  ariaLabel,
  value,
  min,
  max,
  step,
  disabled = false,
  onValueChange,
}: {
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onValueChange: (value: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ clientX: number; value: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const range = max - min;
  const progress = range === 0 ? 0 : clampNumber((value - min) / range, 0, 1) * 100;

  const updateValueFromDragDistance = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      const dragStart = dragStartRef.current;

      if (!track || !dragStart) {
        return;
      }

      const trackRect = track.getBoundingClientRect();
      const dragProgress = trackRect.width === 0 ? 0 : (clientX - dragStart.clientX) / trackRect.width;
      const nextValue = normalizeSteppedValue(dragStart.value + dragProgress * range, min, max, step);

      onValueChange(nextValue);
    },
    [max, min, onValueChange, range, step],
  );

  const adjustValue = (direction: number) => {
    onValueChange(normalizeSteppedValue(value + direction * step, min, max, step));
  };

  const handlePointerDown = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled) {
      return;
    }

    pointerEvent.preventDefault();
    activePointerIdRef.current = pointerEvent.pointerId;
    dragStartRef.current = {
      clientX: pointerEvent.clientX,
      value,
    };
    pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== pointerEvent.pointerId) {
      return;
    }

    pointerEvent.preventDefault();
    updateValueFromDragDistance(pointerEvent.clientX);
  };

  const finishPointerDrag = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== pointerEvent.pointerId) {
      return;
    }

    if (pointerEvent.currentTarget.hasPointerCapture(pointerEvent.pointerId)) {
      pointerEvent.currentTarget.releasePointerCapture(pointerEvent.pointerId);
    }

    activePointerIdRef.current = null;
    dragStartRef.current = null;
    setIsDragging(false);
  };

  const handleKeyDown = (keyboardEvent: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) {
      return;
    }

    switch (keyboardEvent.key) {
      case "ArrowLeft":
      case "ArrowDown":
        keyboardEvent.preventDefault();
        adjustValue(-1);
        break;
      case "ArrowRight":
      case "ArrowUp":
        keyboardEvent.preventDefault();
        adjustValue(1);
        break;
      case "PageDown":
        keyboardEvent.preventDefault();
        adjustValue(-THUMB_ONLY_SLIDER_KEY_STEP_MULTIPLIER);
        break;
      case "PageUp":
        keyboardEvent.preventDefault();
        adjustValue(THUMB_ONLY_SLIDER_KEY_STEP_MULTIPLIER);
        break;
      case "Home":
        keyboardEvent.preventDefault();
        onValueChange(min);
        break;
      case "End":
        keyboardEvent.preventDefault();
        onValueChange(max);
        break;
      default:
        break;
    }
  };

  return (
    <div className={`thumb-only-slider${isDragging ? " is-dragging" : ""}`} data-disabled={disabled ? "true" : undefined}>
      <div className="thumb-only-slider__track" ref={trackRef} aria-hidden="true">
        <span className="thumb-only-slider__fill" style={{ width: `${progress}%` }} />
      </div>
      <button
        className="thumb-only-slider__thumb"
        type="button"
        role="slider"
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        disabled={disabled}
        style={{ left: `${progress}%` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}

function hasFeature(featureIds: FeatureId[], featureId: FeatureId) {
  return featureIds.includes(featureId);
}

function CardPresentationEditSection({
  commonFeatureIds,
  event,
  isActive,
  previewEvent,
  onPresentationChange,
  onPhotoEditOpen,
}: {
  commonFeatureIds: FeatureId[];
  event: SavedEvent;
  isActive: boolean;
  previewEvent: SavedEvent;
  onPresentationChange: (eventId: string, presentationInput: LoveCardPresentationInput) => void;
  onPhotoEditOpen: (eventId: string) => void;
}) {
  const showBackgroundPhoto = hasFeature(commonFeatureIds, "backgroundPhoto");
  const showTextPosition = hasFeature(commonFeatureIds, "textPosition");
  const showBackgroundDim = hasFeature(commonFeatureIds, "backgroundDim");

  return (
    <>
      <AppliedLoveCardPreview event={previewEvent} />

      {showBackgroundPhoto ? (
        <button
          className="background-photo-entry-button"
          type="button"
          disabled={!isActive}
          onClick={() => onPhotoEditOpen(event.id)}
        >
          사진 변경
        </button>
      ) : null}

      {showTextPosition || showBackgroundDim ? (
        <div className="love-edit-range-group">
          {showTextPosition ? (
            <label className="love-edit-range-field">
              <span className="love-edit-field__label">글자 위치</span>
              <ThumbOnlySlider
                ariaLabel="글자 위치"
                min={CARD_TEXT_OFFSET_Y_MIN}
                max={CARD_TEXT_OFFSET_Y_MAX}
                step={1}
                value={-event.textOffsetY}
                disabled={!isActive}
                onValueChange={(nextValue) =>
                  onPresentationChange(event.id, {
                    textOffsetY: normalizeCardTextOffsetY(-nextValue),
                  })
                }
              />
              <span className="love-edit-range-field__labels" aria-hidden="true">
                <span>위로</span>
              </span>
            </label>
          ) : null}

          {showBackgroundDim ? (
            <label className="love-edit-range-field">
              <span className="love-edit-field__label">배경 밝기</span>
              <ThumbOnlySlider
                ariaLabel="배경 밝기"
                min={CARD_BACKGROUND_DIM_OPACITY_MIN}
                max={CARD_BACKGROUND_DIM_OPACITY_MAX}
                step={0.01}
                value={invertCardBackgroundDimOpacity(event.backgroundDimOpacity)}
                disabled={!isActive}
                onValueChange={(nextValue) =>
                  onPresentationChange(event.id, {
                    backgroundDimOpacity: invertCardBackgroundDimOpacity(nextValue),
                  })
                }
              />
              <span className="love-edit-range-field__labels" aria-hidden="true">
                <span>밝게</span>
              </span>
            </label>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function CardTextEditField({
  counterAriaLabel,
  inputRef,
  label,
  maxLength,
  value,
  onChange,
}: {
  counterAriaLabel: string;
  inputRef: RefCallback<HTMLTextAreaElement>;
  label: string;
  maxLength: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="love-edit-field">
      <span className="love-edit-field__header">
        <span className="love-edit-field__label">{label}</span>
        <span className="love-edit-field__counter" aria-label={counterAriaLabel}>
          {value.length}/{maxLength}
        </span>
      </span>
      <textarea
        className="love-edit-field__input love-edit-field__textarea"
        ref={inputRef}
        value={value}
        maxLength={maxLength}
        rows={1}
        onChange={(event) => onChange(limitAndResizeEditTextAreaValue(event.currentTarget, maxLength))}
      />
    </label>
  );
}

function DateTimeEditField({
  isActive,
  label,
  minDate = null,
  selectedDate,
  selectedTime,
  onSelectedDateChange,
  onSelectedTimeChange,
}: {
  isActive: boolean;
  label: string;
  minDate?: DateParts | null;
  selectedDate: DateParts | null;
  selectedTime: TimeParts;
  onSelectedDateChange: (selectedDate: DateParts) => void;
  onSelectedTimeChange: (selectedTime: TimeParts) => void;
}) {
  return (
    <div className="love-edit-field">
      <p className="love-edit-field__label">{label}</p>
      <DateSelector
        isInteractive={isActive}
        minDate={minDate}
        selectedDate={selectedDate}
        onSelectedDateChange={onSelectedDateChange}
      />
      <TimeSelector isInteractive={isActive} selectedTime={selectedTime} onSelectedTimeChange={onSelectedTimeChange} />
    </div>
  );
}

function DailyTimeEditField({
  isActive,
  sleepDayOffset,
  sleepTime,
  wakeTime,
  onSleepTimeChange,
  onWakeTimeChange,
}: {
  isActive: boolean;
  sleepDayOffset: DailySleepDayOffset;
  sleepTime: TimeParts;
  wakeTime: TimeParts;
  onSleepTimeChange: (timeParts: TimeParts, dayOffset: DailySleepDayOffset) => void;
  onWakeTimeChange: (timeParts: TimeParts) => void;
}) {
  return (
    <div className="love-edit-field daily-time-edit-field">
      <div className="category-date-entry">
        <p className="love-edit-field__label">일어나는시간이 언제인가요?</p>
        <TimeSelector isInteractive={isActive} selectedTime={wakeTime} onSelectedTimeChange={onWakeTimeChange} />
      </div>
      <div className="category-date-entry">
        <p className="love-edit-field__label">자는시간이 언제인가요?</p>
        <DailySleepTimeSelector
          isInteractive={isActive}
          selectedDayOffset={sleepDayOffset}
          selectedTime={sleepTime}
          onSelectedSleepTimeChange={onSleepTimeChange}
        />
      </div>
    </div>
  );
}

function CategoryEditExtension({ categoryDefinition }: { categoryDefinition: CategoryDefinition }) {
  const categoryFeatures = getFeatureDefinitions(categoryDefinition.editCategoryFeatureIds);

  if (categoryFeatures.length === 0) {
    return null;
  }

  return (
    <section className="category-edit-extension" aria-label={`${categoryDefinition.label} 카테고리 추가 설정`}>
      <p className="category-edit-extension__title">{categoryDefinition.editCopy.customSettingsTitle}</p>
      <p className="category-edit-extension__description">{categoryDefinition.editCopy.customSettingsDescription}</p>
      <div className="category-edit-extension__features" aria-label="추가 예정 기능">
        {categoryFeatures.map((feature) => (
          <span className="category-edit-extension__feature" key={feature.id}>
            {feature.label}
          </span>
        ))}
      </div>
    </section>
  );
}

function getFeatureLabel(features: FeatureDefinition[], featureId: FeatureDefinition["id"], fallbackLabel: string) {
  return features.find((feature) => feature.id === featureId)?.label ?? fallbackLabel;
}

type StatusBarCardDetailAction = "create" | "change" | "cancel";

function DetailCardActions({
  activeStatusBarEventId,
  categoryDefinition,
  event,
  onCaptureImage,
  onCaptureVideo,
  onClearStatusBar,
  onCreateStatusBar,
  onDelete,
  onEdit,
  onShareCode,
}: {
  activeStatusBarEventId: string | null;
  categoryDefinition: CategoryDefinition;
  event: SavedEvent;
  onCaptureImage: (event: SavedEvent) => Promise<boolean>;
  onCaptureVideo: (event: SavedEvent) => Promise<boolean>;
  onClearStatusBar: (eventId: string) => Promise<boolean>;
  onCreateStatusBar: (event: SavedEvent, preventDismiss: boolean) => Promise<boolean>;
  onDelete: (eventId: string) => void;
  onEdit: (eventId: string) => void;
  onShareCode: (event: SavedEvent) => Promise<boolean>;
}) {
  const [isCardMenuOpen, setIsCardMenuOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isStatusBarConfirmOpen, setIsStatusBarConfirmOpen] = useState(false);
  const [isStatusBarBusy, setIsStatusBarBusy] = useState(false);
  const [isStatusBarConsentChecked, setIsStatusBarConsentChecked] = useState(false);
  const [statusBarFeedback, setStatusBarFeedback] = useState("");
  const [shareMenuStep, setShareMenuStep] = useState<"root" | "capture" | null>(null);
  const [shareFeedback, setShareFeedback] = useState("");
  const cardMenuRef = useRef<HTMLDivElement | null>(null);
  const detailActionFeatures = getFeatureDefinitions(categoryDefinition.detailFeatureIds);
  const hasDetailAction = (featureId: FeatureDefinition["id"]) =>
    detailActionFeatures.some((feature) => feature.id === featureId);
  const statusBarAction: StatusBarCardDetailAction =
    activeStatusBarEventId === event.id ? "cancel" : activeStatusBarEventId ? "change" : "create";
  const statusBarActionLabel =
    statusBarAction === "cancel" ? "상단바 취소" : statusBarAction === "change" ? "상단바 변경" : "상단바 생성";

  useEffect(() => {
    if (!isCardMenuOpen && !isDeleteConfirmOpen && !isStatusBarConfirmOpen && !shareMenuStep) {
      return;
    }

    const closeMenu = () => {
      setIsCardMenuOpen(false);
      setIsDeleteConfirmOpen(false);
      setIsStatusBarConfirmOpen(false);
      setIsStatusBarConsentChecked(false);
      setStatusBarFeedback("");
      setShareMenuStep(null);
    };

    const handlePointerDown = (pointerEvent: PointerEvent) => {
      const targetNode = pointerEvent.target;

      if (!(targetNode instanceof Node) || cardMenuRef.current?.contains(targetNode)) {
        return;
      }

      closeMenu();
    };

    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === "Escape") {
        closeMenu();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCardMenuOpen, isDeleteConfirmOpen, isStatusBarConfirmOpen, shareMenuStep]);

  useEffect(() => {
    if (!shareFeedback) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setShareFeedback("");
    }, 1600);

    return () => window.clearTimeout(timerId);
  }, [shareFeedback]);

  const requestStatusBarPermission = async () => {
    if (Capacitor.getPlatform() !== "android") {
      setStatusBarFeedback("Android 앱에서 사용할 수 있어요.");
      return false;
    }

    setIsStatusBarBusy(true);
    setStatusBarFeedback("");

    try {
      const permissionStatus = await StatusBarCard.requestPermissions();
      const isGranted = permissionStatus.notifications === "granted";

      setStatusBarFeedback(isGranted ? "알림 권한 허용됨" : "알림 권한이 필요해요.");

      return isGranted;
    } catch {
      setStatusBarFeedback("권한 요청 실패");

      return false;
    } finally {
      setIsStatusBarBusy(false);
    }
  };

  const handleStatusBarConsentChange = () => {
    if (isStatusBarConsentChecked) {
      setIsStatusBarConsentChecked(false);
      setStatusBarFeedback("");
      return;
    }

    void requestStatusBarPermission().then((isGranted) => {
      setIsStatusBarConsentChecked(isGranted);
    });
  };

  const createStatusBarCard = () => {
    if (!isStatusBarConsentChecked || isStatusBarBusy) {
      return;
    }

    setIsStatusBarBusy(true);
    setStatusBarFeedback("");

    void onCreateStatusBar(event, isStatusBarConsentChecked)
      .then((isCreated) => {
        if (isCreated) {
          setIsStatusBarConfirmOpen(false);
          setIsStatusBarConsentChecked(false);
          setShareFeedback(statusBarAction === "change" ? "상단바 변경됨" : "상단바 생성됨");
          return;
        }

        setStatusBarFeedback(statusBarAction === "change" ? "상단바 변경 실패" : "상단바 생성 실패");
      })
      .finally(() => {
        setIsStatusBarBusy(false);
      });
  };

  const clearStatusBarCard = () => {
    if (isStatusBarBusy) {
      return;
    }

    setIsCardMenuOpen(false);
    setIsStatusBarBusy(true);
    setShareFeedback("");

    void onClearStatusBar(event.id)
      .then((isCleared) => {
        setShareFeedback(isCleared ? "상단바 취소됨" : "상단바 취소 실패");
      })
      .finally(() => {
        setIsStatusBarBusy(false);
      });
  };

  return (
    <div className="detail-card-menu" ref={cardMenuRef}>
      <button
        className="detail-card-menu__trigger"
        type="button"
        aria-label="카드 메뉴"
        aria-expanded={isCardMenuOpen}
        onClick={() => {
                setIsDeleteConfirmOpen(false);
                setIsStatusBarConfirmOpen(false);
                setIsStatusBarConsentChecked(false);
                setStatusBarFeedback("");
                setShareMenuStep(null);
                setIsCardMenuOpen((currentValue) => !currentValue);
              }}
      >
        <span aria-hidden="true" />
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>
      {isCardMenuOpen ? (
        <div className="detail-card-menu__panel" aria-label="카드 메뉴 목록">
          {hasDetailAction("editEvent") ? (
            <button
              type="button"
              onClick={() => {
                setIsCardMenuOpen(false);
                onEdit(event.id);
              }}
            >
              {getFeatureLabel(detailActionFeatures, "editEvent", "수정하기")}
            </button>
          ) : null}
          {hasDetailAction("statusBarCard") ? (
            <button
              type="button"
              onClick={() => {
                if (statusBarAction === "cancel") {
                  clearStatusBarCard();
                  return;
                }

                setIsCardMenuOpen(false);
                setShareMenuStep(null);
                setIsDeleteConfirmOpen(false);
                setStatusBarFeedback("");
                setIsStatusBarConsentChecked(false);
                setIsStatusBarConfirmOpen(true);
              }}
            >
              {statusBarActionLabel}
            </button>
          ) : null}
          {hasDetailAction("shareCapture") || hasDetailAction("shareCode") ? (
            <button
              type="button"
              onClick={() => {
                setIsCardMenuOpen(false);
                setIsStatusBarConfirmOpen(false);
                setShareMenuStep("root");
              }}
            >
              공유하기
            </button>
          ) : null}
          {hasDetailAction("deleteEvent") ? (
            <button
              type="button"
              onClick={() => {
                setIsCardMenuOpen(false);
                setShareMenuStep(null);
                setIsStatusBarConfirmOpen(false);
                setIsDeleteConfirmOpen(true);
              }}
            >
              {getFeatureLabel(detailActionFeatures, "deleteEvent", "삭제하기")}
            </button>
          ) : null}
        </div>
      ) : null}
      {shareMenuStep === "root" ? (
        <div className="detail-card-menu__share-panel" aria-label="공유 방법 선택">
          {hasDetailAction("shareCapture") ? (
            <button type="button" onClick={() => setShareMenuStep("capture")}>
              {getFeatureLabel(detailActionFeatures, "shareCapture", "캡쳐하기")}
            </button>
          ) : null}
          {hasDetailAction("shareCode") ? (
            <button
              type="button"
              onClick={() => {
                setShareMenuStep(null);
                void onShareCode(event).then((isCopied) => {
                  setShareFeedback(isCopied ? (event.backgroundPhoto ? "코드 복사됨 · 사진 제외" : "공유코드 복사됨") : "복사 실패");
                });
              }}
            >
              공유코드 복사
            </button>
          ) : null}
        </div>
      ) : null}
      {shareMenuStep === "capture" ? (
        <div className="detail-card-menu__share-panel" aria-label="캡쳐 방식 선택">
          <button
            type="button"
            onClick={() => {
              setShareMenuStep(null);
              void onCaptureImage(event).then((isSaved) => {
                setShareFeedback(isSaved ? "갤러리에 저장됨" : "저장 실패");
              });
            }}
          >
            사진으로 캡쳐하기
          </button>
          <button
            type="button"
            onClick={() => {
              setShareMenuStep(null);
              void onCaptureVideo(event).then((isSaved) => {
                setShareFeedback(isSaved ? "갤러리에 저장됨" : "저장 실패");
              });
            }}
          >
            영상으로 캡쳐하기
          </button>
        </div>
      ) : null}
      {isDeleteConfirmOpen ? (
        <div className="detail-card-menu__confirm" aria-label="삭제 확인">
          <p>정말 삭제하시겠습니까</p>
          <div>
            <button type="button" onClick={() => setIsDeleteConfirmOpen(false)}>
              취소
            </button>
            <button type="button" onClick={() => onDelete(event.id)}>
              삭제
            </button>
          </div>
        </div>
      ) : null}
      {isStatusBarConfirmOpen ? (
        <div className="detail-card-menu__status-panel" aria-label={`${statusBarActionLabel} 확인`}>
          <p className="detail-card-menu__status-title">{statusBarActionLabel}</p>
          <label className="detail-card-menu__status-check">
            <input
              type="checkbox"
              checked={isStatusBarConsentChecked}
              disabled={isStatusBarBusy}
              onChange={handleStatusBarConsentChange}
            />
            <span>상단바 지우기 방지 동의</span>
          </label>
          <p className="detail-card-menu__status-hint">
            체크하면 알림 권한 설정이
            <br />
            뜰 수 있어요.
          </p>
          {statusBarFeedback ? (
            <p className="detail-card-menu__status-feedback" aria-live="polite">
              {statusBarFeedback}
            </p>
          ) : null}
          <div className="detail-card-menu__status-actions">
            <button
              type="button"
              disabled={isStatusBarBusy}
              onClick={() => {
                setIsStatusBarConfirmOpen(false);
                setIsStatusBarConsentChecked(false);
                setStatusBarFeedback("");
              }}
            >
              취소
            </button>
            <button type="button" disabled={!isStatusBarConsentChecked || isStatusBarBusy} onClick={createStatusBarCard}>
              확인
            </button>
          </div>
        </div>
      ) : null}
      {shareFeedback ? (
        <div className="detail-card-menu__feedback" aria-live="polite">
          {shareFeedback}
        </div>
      ) : null}
    </div>
  );
}

function LoveMilestoneList({ items }: { items: LoveMilestoneItem[] }) {
  return (
    <div className="love-milestone-list">
      {items.map((item) => (
        <div className={`love-milestone-item love-milestone-item--${item.kind}`} key={item.id} data-notification-key={item.notificationKey}>
          <span className="love-milestone-item__label">{item.label}</span>
          <span className="love-milestone-item__remaining">{item.remainingLabel}</span>
          <span className="love-milestone-item__date">{item.targetDateLabel}</span>
        </div>
      ))}
    </div>
  );
}

function LoveMilestoneSection({
  emptyLabel,
  items,
  title,
}: {
  emptyLabel: string;
  items: LoveMilestoneItem[];
  title: string;
}) {
  return (
    <section className="love-milestone-section" aria-label={title}>
      <p className="love-milestone-section__title">{title}</p>
      {items.length > 0 ? (
        <LoveMilestoneList items={items} />
      ) : (
        <p className="love-milestone-section__empty">{emptyLabel}</p>
      )}
    </section>
  );
}

function FeatureBlockCloseButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="feature-block-close-button" type="button" aria-label={label} onClick={onClick}>
      <span aria-hidden="true">x</span>
    </button>
  );
}

function LovePromiseShortcutBlock({ onClick }: { onClick: () => void }) {
  return (
    <section className="love-promise-shortcut-block" aria-label="약속잡기">
      <button className="love-promise-shortcut-block__button" type="button" onClick={onClick}>
        약속잡기
      </button>
    </section>
  );
}

function AbstinenceRecordBlock({ event }: { event: SavedAbstinenceEvent }) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setIsOpen(false);
  }, [event.id]);

  if (!isOpen) {
    return (
      <section className="abstinence-record-block abstinence-record-block--collapsed" aria-label="기록">
        <button className="abstinence-record-block__toggle" type="button" onClick={() => setIsOpen(true)}>
          기록
        </button>
      </section>
    );
  }

  return (
    <section className="abstinence-record-block" aria-label="금주 금연 기록">
      <div className="abstinence-record-block__header">
        <div>
          <p className="abstinence-record-block__eyebrow">기록</p>
          <h2 className="abstinence-record-block__title">나의 기록</h2>
        </div>
        <div className="feature-block-actions">
          <FeatureBlockCloseButton label="기록 닫기" onClick={() => setIsOpen(false)} />
        </div>
      </div>
      <div className="abstinence-record-block__stats">
        <p>최고기록 : {event.bestRecordDayCount.toLocaleString("ko-KR")}일</p>
        <p>리셋 횟수: {event.resetCount.toLocaleString("ko-KR")}회</p>
      </div>
    </section>
  );
}

function ResetStartTimeBlock({ event, onReset }: { event: SavedEvent; onReset: (eventId: string) => void }) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setIsConfirmOpen(false);
    setFeedback("");
  }, [event.id]);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setFeedback("");
    }, 1600);

    return () => window.clearTimeout(timerId);
  }, [feedback]);

  const resetStartTime = () => {
    onReset(event.id);
    setIsConfirmOpen(false);
    setFeedback("현재 시간으로 리셋됨");
  };

  if (!isConfirmOpen) {
    return (
      <section className="reset-start-time-block reset-start-time-block--collapsed" aria-label="리셋">
        <button
          className={`reset-start-time-block__toggle${feedback ? " has-feedback" : ""}`}
          type="button"
          onClick={() => {
            setFeedback("");
            setIsConfirmOpen(true);
          }}
        >
          {feedback || "리셋"}
        </button>
      </section>
    );
  }

  return (
    <section className="reset-start-time-block" aria-label="리셋 확인">
      <div className="reset-start-time-block__header">
        <div>
          <p className="reset-start-time-block__eyebrow">카운터</p>
          <h2 className="reset-start-time-block__title">리셋</h2>
        </div>
        <div className="feature-block-actions">
          <FeatureBlockCloseButton label="리셋 닫기" onClick={() => setIsConfirmOpen(false)} />
        </div>
      </div>
      <p className="reset-start-time-block__description">정말 리셋할까요?</p>
      <div className="reset-start-time-block__actions">
        <button type="button" onClick={() => setIsConfirmOpen(false)}>
          취소
        </button>
        <button type="button" onClick={resetStartTime}>
          리셋
        </button>
      </div>
    </section>
  );
}

function PromiseDetailsBlock({
  event,
  onSave,
}: {
  event: SavedPromiseEvent;
  onSave: (eventId: string, promiseDetails: PromiseDetailFields) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [draftDetails, setDraftDetails] = useState<PromiseDetailFields>(() => event.promiseDetails);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setIsOpen(false);
    setDraftDetails(event.promiseDetails);
    setFeedback("");
  }, [event.id]);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setFeedback("");
    }, 1600);

    return () => window.clearTimeout(timerId);
  }, [feedback]);

  const updateDraftDetail = (fieldId: keyof PromiseDetailFields, value: string, maxLength: number) => {
    setDraftDetails((currentDetails) => ({
      ...currentDetails,
      [fieldId]: limitPromiseDetailText(value, maxLength),
    }));
    setFeedback("");
  };

  const savePromiseDetails = () => {
    const normalizedDetails = normalizePromiseDetailFields(draftDetails);

    setDraftDetails(normalizedDetails);
    onSave(event.id, normalizedDetails);
    setFeedback("저장됨");
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <section className="promise-details-block promise-details-block--collapsed" aria-label="약속 상세보기">
        <button className="promise-details-block__toggle" type="button" onClick={() => setIsOpen(true)}>
          약속 상세보기
        </button>
      </section>
    );
  }

  return (
    <section className="promise-details-block" aria-label="약속 상세보기">
      <div className="promise-details-block__header">
        <div>
          <p className="promise-details-block__eyebrow">약속</p>
          <h2 className="promise-details-block__title">약속 상세보기</h2>
        </div>
        <div className="feature-block-actions">
          <FeatureBlockCloseButton label="약속 상세보기 닫기" onClick={() => setIsOpen(false)} />
        </div>
      </div>

      <div className="promise-details-form">
        {PROMISE_DETAIL_FIELDS.map((field) => (
          <label className="promise-details-field" key={field.id}>
            <span>{field.label}</span>
            <textarea
              value={draftDetails[field.id]}
              maxLength={field.maxLength}
              rows={field.rows}
              placeholder={field.placeholder}
              onChange={(event) => updateDraftDetail(field.id, event.currentTarget.value, field.maxLength)}
            />
          </label>
        ))}
      </div>

      <div className="promise-details-actions">
        {feedback ? (
          <p className="promise-details-feedback" aria-live="polite">
            {feedback}
          </p>
        ) : null}
        <button className="promise-details-save" type="button" onClick={savePromiseDetails}>
          저장하기
        </button>
      </div>
    </section>
  );
}

function ExamFocusBlock({
  event,
  onFocusDurationAdd,
  onFocusDurationReset,
}: {
  event: SavedExamEvent;
  onFocusDurationAdd: (eventId: string, durationMs: number) => void;
  onFocusDurationReset: (eventId: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeMode, setActiveMode] = useState<"pomodoro" | "stopwatch">("pomodoro");
  const [focusMinutes, setFocusMinutes] = useState(POMODORO_DEFAULT_FOCUS_MINUTES);
  const [breakMinutes, setBreakMinutes] = useState(POMODORO_DEFAULT_BREAK_MINUTES);
  const [pomodoroPhase, setPomodoroPhase] = useState<"focus" | "break">("focus");
  const [pomodoroRemainingMs, setPomodoroRemainingMs] = useState(() =>
    getTimerDurationMs(POMODORO_DEFAULT_FOCUS_MINUTES),
  );
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(false);
  const [stopwatchElapsedMs, setStopwatchElapsedMs] = useState(0);
  const [isStopwatchRunning, setIsStopwatchRunning] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [resetFeedback, setResetFeedback] = useState("");
  const focusMinutesRef = useRef(focusMinutes);
  const breakMinutesRef = useRef(breakMinutes);
  const pomodoroPhaseRef = useRef(pomodoroPhase);
  const pomodoroRemainingMsRef = useRef(pomodoroRemainingMs);
  const lastPomodoroTickRef = useRef<number | null>(null);
  const stopwatchElapsedMsRef = useRef(stopwatchElapsedMs);
  const lastStopwatchTickRef = useRef<number | null>(null);
  const pomodoroPhaseDurationMs =
    pomodoroPhase === "focus" ? getTimerDurationMs(focusMinutes) : getTimerDurationMs(breakMinutes);
  const pomodoroProgress = 1 - pomodoroRemainingMs / Math.max(1, pomodoroPhaseDurationMs);

  useEffect(() => {
    focusMinutesRef.current = focusMinutes;
  }, [focusMinutes]);

  useEffect(() => {
    breakMinutesRef.current = breakMinutes;
  }, [breakMinutes]);

  useEffect(() => {
    pomodoroPhaseRef.current = pomodoroPhase;
  }, [pomodoroPhase]);

  useEffect(() => {
    pomodoroRemainingMsRef.current = pomodoroRemainingMs;
  }, [pomodoroRemainingMs]);

  useEffect(() => {
    stopwatchElapsedMsRef.current = stopwatchElapsedMs;
  }, [stopwatchElapsedMs]);

  useEffect(() => {
    setIsOpen(false);
    setActiveMode("pomodoro");
    setIsPomodoroRunning(false);
    setPomodoroPhase("focus");
    setPomodoroRemainingMs(getTimerDurationMs(focusMinutesRef.current));
    setIsStopwatchRunning(false);
    setStopwatchElapsedMs(0);
    setIsResetConfirmOpen(false);
    setResetFeedback("");
  }, [event.id]);

  useEffect(() => {
    if (isPomodoroRunning || pomodoroPhase !== "focus") {
      return;
    }

    const nextRemainingMs = getTimerDurationMs(focusMinutes);
    pomodoroRemainingMsRef.current = nextRemainingMs;
    setPomodoroRemainingMs(nextRemainingMs);
  }, [focusMinutes, isPomodoroRunning, pomodoroPhase]);

  useEffect(() => {
    if (isPomodoroRunning || pomodoroPhase !== "break") {
      return;
    }

    const nextRemainingMs = getTimerDurationMs(breakMinutes);
    pomodoroRemainingMsRef.current = nextRemainingMs;
    setPomodoroRemainingMs(nextRemainingMs);
  }, [breakMinutes, isPomodoroRunning, pomodoroPhase]);

  useEffect(() => {
    if (!isPomodoroRunning) {
      lastPomodoroTickRef.current = null;
      return;
    }

    lastPomodoroTickRef.current = Date.now();
    const timerId = window.setInterval(() => {
      const nowTimeMs = Date.now();
      const previousTimeMs = lastPomodoroTickRef.current ?? nowTimeMs;
      let deltaMs = Math.max(0, nowTimeMs - previousTimeMs);
      let nextPhase = pomodoroPhaseRef.current;
      let nextRemainingMs = pomodoroRemainingMsRef.current;
      let focusDurationToAddMs = 0;
      let alarmCount = 0;
      let loopGuard = 0;

      lastPomodoroTickRef.current = nowTimeMs;

      while (deltaMs > 0 && loopGuard < 8) {
        const consumedMs = Math.min(nextRemainingMs, deltaMs);

        if (nextPhase === "focus") {
          focusDurationToAddMs += consumedMs;
        }

        nextRemainingMs -= consumedMs;
        deltaMs -= consumedMs;

        if (nextRemainingMs > 0) {
          break;
        }

        alarmCount += 1;
        nextPhase = nextPhase === "focus" ? "break" : "focus";
        nextRemainingMs =
          nextPhase === "focus"
            ? getTimerDurationMs(focusMinutesRef.current)
            : getTimerDurationMs(breakMinutesRef.current);
        loopGuard += 1;
      }

      if (focusDurationToAddMs > 0) {
        onFocusDurationAdd(event.id, focusDurationToAddMs);
      }

      pomodoroPhaseRef.current = nextPhase;
      pomodoroRemainingMsRef.current = nextRemainingMs;
      setPomodoroPhase(nextPhase);
      setPomodoroRemainingMs(nextRemainingMs);

      if (alarmCount > 0) {
        void playFocusAlarm();
      }
    }, FOCUS_TIMER_TICK_MS);

    return () => window.clearInterval(timerId);
  }, [event.id, isPomodoroRunning, onFocusDurationAdd]);

  useEffect(() => {
    if (!isStopwatchRunning) {
      lastStopwatchTickRef.current = null;
      return;
    }

    lastStopwatchTickRef.current = Date.now();
    const timerId = window.setInterval(() => {
      const nowTimeMs = Date.now();
      const previousTimeMs = lastStopwatchTickRef.current ?? nowTimeMs;
      const deltaMs = Math.max(0, nowTimeMs - previousTimeMs);
      const nextElapsedMs = stopwatchElapsedMsRef.current + deltaMs;

      lastStopwatchTickRef.current = nowTimeMs;
      stopwatchElapsedMsRef.current = nextElapsedMs;
      setStopwatchElapsedMs(nextElapsedMs);

      if (deltaMs > 0) {
        onFocusDurationAdd(event.id, deltaMs);
      }
    }, FOCUS_TIMER_TICK_MS);

    return () => window.clearInterval(timerId);
  }, [event.id, isStopwatchRunning, onFocusDurationAdd]);

  useEffect(() => {
    if (!resetFeedback) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setResetFeedback("");
    }, 1600);

    return () => window.clearTimeout(timerId);
  }, [resetFeedback]);

  const resetPomodoro = () => {
    const nextRemainingMs = getTimerDurationMs(focusMinutes);

    setIsPomodoroRunning(false);
    setPomodoroPhase("focus");
    setPomodoroRemainingMs(nextRemainingMs);
    pomodoroPhaseRef.current = "focus";
    pomodoroRemainingMsRef.current = nextRemainingMs;
    lastPomodoroTickRef.current = null;
  };

  const resetStopwatch = () => {
    setIsStopwatchRunning(false);
    setStopwatchElapsedMs(0);
    stopwatchElapsedMsRef.current = 0;
    lastStopwatchTickRef.current = null;
  };

  const resetFocusDuration = () => {
    onFocusDurationReset(event.id);
    setIsResetConfirmOpen(false);
    setResetFeedback("집중시간 리셋됨");
  };

  if (!isOpen) {
    return (
      <section className="exam-focus-block exam-focus-block--collapsed" aria-label="집중">
        <button className="exam-focus-block__toggle" type="button" onClick={() => setIsOpen(true)}>
          집중
        </button>
      </section>
    );
  }

  return (
    <section className="exam-focus-block" aria-label="시험 집중">
      <div className="exam-focus-block__header">
        <div>
          <p className="exam-focus-block__eyebrow">시험</p>
          <h2 className="exam-focus-block__title">집중</h2>
        </div>
        <div className="feature-block-actions">
          <FeatureBlockCloseButton
            label="집중 닫기"
            onClick={() => {
              setIsOpen(false);
            }}
          />
        </div>
      </div>

      <div className="exam-focus-block__total" aria-live="polite">
        집중시간:{formatFocusDuration(event.focusDurationMs)}
      </div>

      <div className="exam-focus-mode-tabs" aria-label="집중 모드 선택">
        <button
          className={activeMode === "pomodoro" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveMode("pomodoro")}
        >
          뽀모도로
        </button>
        <button
          className={activeMode === "stopwatch" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveMode("stopwatch")}
        >
          집중타이머
        </button>
      </div>

      {activeMode === "pomodoro" ? (
        <div className="pomodoro-panel" aria-label="뽀모도로">
          <div className="pomodoro-settings">
            <label>
              <span>집중시간</span>
              <input
                type="number"
                min={POMODORO_MIN_MINUTES}
                max={POMODORO_MAX_MINUTES}
                value={focusMinutes}
                disabled={isPomodoroRunning}
                onChange={(inputEvent) => setFocusMinutes(normalizeTimerMinutes(Number(inputEvent.currentTarget.value)))}
              />
              <span>분</span>
            </label>
            <label>
              <span>휴식시간</span>
              <input
                type="number"
                min={POMODORO_MIN_MINUTES}
                max={POMODORO_MAX_MINUTES}
                value={breakMinutes}
                disabled={isPomodoroRunning}
                onChange={(inputEvent) => setBreakMinutes(normalizeTimerMinutes(Number(inputEvent.currentTarget.value)))}
              />
              <span>분</span>
            </label>
          </div>

          <div
            className={`pomodoro-dial pomodoro-dial--${pomodoroPhase}`}
            style={{ "--pomodoro-progress": `${clampNumber(pomodoroProgress, 0, 1) * 360}deg` } as CSSProperties}
            aria-label={`${pomodoroPhase === "focus" ? "집중" : "휴식"} ${formatTimerClock(pomodoroRemainingMs)}`}
          >
            <div className="pomodoro-dial__inner">
              <span className="pomodoro-dial__phase">{pomodoroPhase === "focus" ? "집중" : "휴식"}</span>
              <span className="pomodoro-dial__time">{formatTimerClock(pomodoroRemainingMs)}</span>
            </div>
          </div>

          <div className="focus-control-row">
            <button type="button" onClick={() => setIsPomodoroRunning(true)} disabled={isPomodoroRunning}>
              시작
            </button>
            <button type="button" onClick={() => setIsPomodoroRunning(false)} disabled={!isPomodoroRunning}>
              일시정지
            </button>
            <button type="button" onClick={resetPomodoro}>
              리셋
            </button>
          </div>
        </div>
      ) : (
        <div className="stopwatch-panel" aria-label="집중타이머">
          <div className="stopwatch-display" aria-live="polite">
            {formatTimerClock(stopwatchElapsedMs)}
          </div>
          <div className="focus-control-row">
            <button type="button" onClick={() => setIsStopwatchRunning(true)} disabled={isStopwatchRunning}>
              시작
            </button>
            <button type="button" onClick={() => setIsStopwatchRunning(false)} disabled={!isStopwatchRunning}>
              일시정지
            </button>
            <button type="button" onClick={resetStopwatch}>
              리셋
            </button>
          </div>
        </div>
      )}

      <div className="exam-focus-reset-row">
        {resetFeedback ? (
          <p className="exam-focus-reset-row__feedback" aria-live="polite">
            {resetFeedback}
          </p>
        ) : null}
        {isResetConfirmOpen ? (
          <div className="exam-focus-reset-confirm" aria-label="집중시간 리셋 확인">
            <p>정말 리셋할까요?</p>
            <div>
              <button type="button" onClick={() => setIsResetConfirmOpen(false)}>
                취소
              </button>
              <button type="button" onClick={resetFocusDuration}>
                리셋
              </button>
            </div>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setResetFeedback("");
            setIsResetConfirmOpen(true);
          }}
        >
          집중시간 리셋
        </button>
      </div>
    </section>
  );
}

function LoveMilestoneBlock({ event }: { event: SavedLoveEvent }) {
  const [nowDateTime, setNowDateTime] = useState(() => new Date());
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const milestoneGroups = getLoveMilestoneGroups(event, nowDateTime);
  const hiddenMilestoneCount = milestoneGroups.hiddenMilestones.length;

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowDateTime(new Date());
    }, SECOND_CARD_TICK_MS);

    return () => window.clearInterval(timerId);
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setIsExpanded(false);
  }, [event.id]);

  const closeBlock = () => {
    setIsOpen(false);
    setIsExpanded(false);
  };

  if (!isOpen) {
    return (
      <section className="love-milestone-block love-milestone-block--collapsed" aria-label="기념일">
        <button className="love-milestone-block__toggle" type="button" onClick={() => setIsOpen(true)}>
          기념일 보기
        </button>
      </section>
    );
  }

  return (
    <section className="love-milestone-block" aria-label="다가오는 기념일">
      <div className="love-milestone-block__header">
        <div>
          <p className="love-milestone-block__eyebrow">기념일</p>
          <h2 className="love-milestone-block__title">다가오는 순간</h2>
        </div>
        <div className="feature-block-actions">
          <button
            className="love-milestone-block__notify"
            type="button"
            disabled
            aria-label="기념일 알림받기 준비 중"
          >
            알림받기
          </button>
          <FeatureBlockCloseButton label="기념일 닫기" onClick={closeBlock} />
        </div>
      </div>

      <LoveMilestoneSection
        title="디데이"
        items={milestoneGroups.visibleDayMilestones}
        emptyLabel="다가오는 일째가 없어요."
      />
      <LoveMilestoneSection
        title="주년"
        items={milestoneGroups.visibleAnniversaryMilestones}
        emptyLabel="다가오는 주년이 없어요."
      />
      <LoveMilestoneSection
        title="디세컨드"
        items={milestoneGroups.visibleSecondMilestones}
        emptyLabel="다가오는 기념초가 없어요."
      />

      {hiddenMilestoneCount > 0 ? (
        <>
          <button className="love-milestone-block__more" type="button" onClick={() => setIsExpanded((currentValue) => !currentValue)}>
            <span className="love-milestone-block__more-inner">
              <span className="love-milestone-block__more-label">{isExpanded ? "접기" : "더보기"}</span>
              {!isExpanded ? (
                <span className="love-milestone-block__more-count">{hiddenMilestoneCount.toLocaleString("ko-KR")}</span>
              ) : null}
            </span>
          </button>
          {isExpanded ? (
            <section className="love-milestone-section love-milestone-section--more" aria-label="더 많은 기념일">
              <p className="love-milestone-section__title">더보기</p>
              <div className="love-milestone-more-window">
                <LoveMilestoneList items={milestoneGroups.hiddenMilestones} />
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function EventDetailPage({
  activeStatusBarEventId,
  event,
  onCaptureImage,
  onCaptureVideo,
  onClearStatusBar,
  onCreateStatusBar,
  onDelete,
  onEdit,
  onExamFocusDurationAdd,
  onExamFocusDurationReset,
  onPromiseDetailsSave,
  onPromiseQuickCreate,
  onResetStartTime,
  onShareCode,
}: {
  activeStatusBarEventId: string | null;
  event: SavedEvent;
  onCaptureImage: (event: SavedEvent) => Promise<boolean>;
  onCaptureVideo: (event: SavedEvent) => Promise<boolean>;
  onClearStatusBar: (eventId: string) => Promise<boolean>;
  onCreateStatusBar: (event: SavedEvent, preventDismiss: boolean) => Promise<boolean>;
  onDelete: (eventId: string) => void;
  onEdit: (eventId: string) => void;
  onExamFocusDurationAdd: (eventId: string, durationMs: number) => void;
  onExamFocusDurationReset: (eventId: string) => void;
  onPromiseDetailsSave: (eventId: string, promiseDetails: PromiseDetailFields) => void;
  onPromiseQuickCreate: (returnEventId: string) => void;
  onResetStartTime: (eventId: string) => void;
  onShareCode: (event: SavedEvent) => Promise<boolean>;
}) {
  return (
    <LoveEventDetail
      activeStatusBarEventId={activeStatusBarEventId}
      event={event}
      onCaptureImage={onCaptureImage}
      onCaptureVideo={onCaptureVideo}
      onClearStatusBar={onClearStatusBar}
      onCreateStatusBar={onCreateStatusBar}
      onDelete={onDelete}
      onEdit={onEdit}
      onExamFocusDurationAdd={onExamFocusDurationAdd}
      onExamFocusDurationReset={onExamFocusDurationReset}
      onPromiseDetailsSave={onPromiseDetailsSave}
      onPromiseQuickCreate={onPromiseQuickCreate}
      onResetStartTime={onResetStartTime}
      onShareCode={onShareCode}
    />
  );
}

function LoveEventDetail({
  activeStatusBarEventId,
  event,
  onCaptureImage,
  onCaptureVideo,
  onClearStatusBar,
  onCreateStatusBar,
  onDelete,
  onEdit,
  onExamFocusDurationAdd,
  onExamFocusDurationReset,
  onPromiseDetailsSave,
  onPromiseQuickCreate,
  onResetStartTime,
  onShareCode,
}: {
  activeStatusBarEventId: string | null;
  event: SavedEvent;
  onCaptureImage: (event: SavedEvent) => Promise<boolean>;
  onCaptureVideo: (event: SavedEvent) => Promise<boolean>;
  onClearStatusBar: (eventId: string) => Promise<boolean>;
  onCreateStatusBar: (event: SavedEvent, preventDismiss: boolean) => Promise<boolean>;
  onDelete: (eventId: string) => void;
  onEdit: (eventId: string) => void;
  onExamFocusDurationAdd: (eventId: string, durationMs: number) => void;
  onExamFocusDurationReset: (eventId: string) => void;
  onPromiseDetailsSave: (eventId: string, promiseDetails: PromiseDetailFields) => void;
  onPromiseQuickCreate: (returnEventId: string) => void;
  onResetStartTime: (eventId: string) => void;
  onShareCode: (event: SavedEvent) => Promise<boolean>;
}) {
  const [nowDateTime, setNowDateTime] = useState(() => new Date());
  const categoryDefinition = getCategoryDefinition(event.eventType);
  const cardDisplay = getSecondCardDisplayForEvent(event, nowDateTime);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowDateTime(new Date());
    }, SECOND_CARD_TICK_MS);

    return () => window.clearInterval(timerId);
  }, []);

  return (
    <section className="detail-content" aria-label={`${categoryDefinition.label} 상세`}>
      <div
        className={`detail-love-card${event.backgroundPhoto ? " has-background-photo" : ""}`}
        aria-label={`${event.title} 상세 카드`}
        style={getLoveCardPresentationStyle(event)}
      >
        {event.backgroundPhoto ? <CardBackgroundPhotoLayer photo={event.backgroundPhoto} /> : null}
        <DetailCardActions
          activeStatusBarEventId={activeStatusBarEventId}
          categoryDefinition={categoryDefinition}
          event={event}
          onCaptureImage={onCaptureImage}
          onCaptureVideo={onCaptureVideo}
          onClearStatusBar={onClearStatusBar}
          onCreateStatusBar={onCreateStatusBar}
          onDelete={onDelete}
          onEdit={onEdit}
          onShareCode={onShareCode}
        />
        <div className="detail-love-card__text">
          <p className="detail-love-card__title">{event.title}</p>
          <SecondCardSecondsText className="detail-love-card__seconds" cardDisplay={cardDisplay} />
          <p className="detail-love-card__day-count">{cardDisplay.dayLabel}</p>
          <p className="detail-love-card__message">{event.message}</p>
        </div>
      </div>
      {event.eventType === "love" && hasFeature(categoryDefinition.detailBlockFeatureIds, "loveMilestoneBlock") ? (
        <LoveMilestoneBlock event={event} />
      ) : null}
      {event.eventType === "exam" && hasFeature(categoryDefinition.detailBlockFeatureIds, "examFocusBlock") ? (
        <ExamFocusBlock
          event={event}
          onFocusDurationAdd={onExamFocusDurationAdd}
          onFocusDurationReset={onExamFocusDurationReset}
        />
      ) : null}
      {event.eventType === "love" ? <LovePromiseShortcutBlock onClick={() => onPromiseQuickCreate(event.id)} /> : null}
      {event.eventType === "abstinence" && hasFeature(categoryDefinition.detailBlockFeatureIds, "abstinenceRecordBlock") ? (
        <AbstinenceRecordBlock event={event} />
      ) : null}
      {hasFeature(categoryDefinition.detailBlockFeatureIds, "resetStartTimeBlock") ? (
        <ResetStartTimeBlock event={event} onReset={onResetStartTime} />
      ) : null}
      {event.eventType === "promise" && hasFeature(categoryDefinition.detailBlockFeatureIds, "promiseDetailsBlock") ? (
        <PromiseDetailsBlock event={event} onSave={onPromiseDetailsSave} />
      ) : null}
    </section>
  );
}

function EventEditPage({
  event,
  isActive,
  onDetailsApply,
  onPresentationChange,
  onPhotoEditOpen,
}: {
  event: SavedEvent;
  isActive: boolean;
  onDetailsApply: (eventId: string, eventInput: EventDetailsUpdateInput) => void;
  onPresentationChange: (eventId: string, presentationInput: LoveCardPresentationInput) => void;
  onPhotoEditOpen: (eventId: string) => void;
}) {
  return (
    <LoveEventEdit
      event={event}
      isActive={isActive}
      onDetailsApply={onDetailsApply}
      onPresentationChange={onPresentationChange}
      onPhotoEditOpen={onPhotoEditOpen}
    />
  );
}

function LoveEventEdit({
  event,
  isActive,
  onDetailsApply,
  onPresentationChange,
  onPhotoEditOpen,
}: {
  event: SavedEvent;
  isActive: boolean;
  onDetailsApply: (eventId: string, eventInput: EventDetailsUpdateInput) => void;
  onPresentationChange: (eventId: string, presentationInput: LoveCardPresentationInput) => void;
  onPhotoEditOpen: (eventId: string) => void;
}) {
  const categoryDefinition = getCategoryDefinition(event.eventType);
  const commonFeatureIds = categoryDefinition.editCommonFeatureIds;
  const [countdownMinDate] = useState(() => getTodayParts());
  const [titleDraft, setTitleDraft] = useState(event.title);
  const [selectedDateDraft, setSelectedDateDraft] = useState<DateParts | null>(event.selectedDate);
  const [selectedTimeDraft, setSelectedTimeDraft] = useState<TimeParts>(event.selectedTime ?? getDefaultTimeParts());
  const [dailySleepTimeDraft, setDailySleepTimeDraft] = useState<TimeParts>(
    event.eventType === "daily" ? event.sleepTime : DAILY_DEFAULT_SLEEP_TIME,
  );
  const [dailySleepDayOffsetDraft, setDailySleepDayOffsetDraft] = useState<DailySleepDayOffset>(
    event.eventType === "daily" ? event.sleepDayOffset : DAILY_DEFAULT_SLEEP_DAY_OFFSET,
  );
  const [messageDraft, setMessageDraft] = useState(event.message);
  const [applyError, setApplyError] = useState("");
  const titleTextAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const messageTextAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const setTitleTextAreaRef = useCallback((element: HTMLTextAreaElement | null) => {
    titleTextAreaRef.current = element;
  }, []);
  const setMessageTextAreaRef = useCallback((element: HTMLTextAreaElement | null) => {
    messageTextAreaRef.current = element;
  }, []);

  useEffect(() => {
    setTitleDraft(event.title);
    setSelectedDateDraft(event.selectedDate);
    setSelectedTimeDraft(event.selectedTime ?? getDefaultTimeParts());
    setDailySleepTimeDraft(event.eventType === "daily" ? event.sleepTime : DAILY_DEFAULT_SLEEP_TIME);
    setDailySleepDayOffsetDraft(event.eventType === "daily" ? event.sleepDayOffset : DAILY_DEFAULT_SLEEP_DAY_OFFSET);
    setMessageDraft(event.message);
    setApplyError("");
  }, [
    event.eventType,
    event.id,
    event.message,
    event.selectedDate,
    event.selectedTime,
    event.title,
    event.eventType === "daily" ? event.sleepDayOffset : DAILY_DEFAULT_SLEEP_DAY_OFFSET,
    event.eventType === "daily" ? event.sleepTime : DAILY_DEFAULT_SLEEP_TIME,
  ]);

  useEffect(() => {
    if (titleTextAreaRef.current) {
      resizeEditTextArea(titleTextAreaRef.current);
    }

    if (messageTextAreaRef.current) {
      resizeEditTextArea(messageTextAreaRef.current);
    }
  }, [messageDraft, titleDraft]);

  const textDefaults = getEventTextDefaults(event.eventType);
  const previewEvent: SavedEvent =
    event.eventType === "daily"
      ? {
          ...event,
          title: normalizeCardText(titleDraft, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
          message: normalizeCardText(messageDraft, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
          selectedDate: selectedDateDraft ?? event.selectedDate,
          selectedTime: selectedTimeDraft,
          sleepTime: dailySleepTimeDraft,
          sleepDayOffset: dailySleepDayOffsetDraft,
        }
      : {
          ...event,
          title: normalizeCardText(titleDraft, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
          message: normalizeCardText(messageDraft, textDefaults.message, SECOND_CARD_MESSAGE_MAX_LENGTH),
          selectedDate: selectedDateDraft ?? event.selectedDate,
          selectedTime: selectedTimeDraft,
        };

  const applyLoveDetails = () => {
    const nextSelectedDate = selectedDateDraft ?? event.selectedDate;

    if (event.eventType === "daily") {
      if (!isValidDailyTimeRange(selectedTimeDraft, dailySleepTimeDraft, dailySleepDayOffsetDraft)) {
        setApplyError("자는 시간은 일어나는 시간 이후로 설정해주세요.");
        return;
      }

      setApplyError("");
      onDetailsApply(event.id, {
        title: titleDraft,
        message: messageDraft,
        selectedDate: nextSelectedDate,
        selectedTime: selectedTimeDraft,
        sleepTime: dailySleepTimeDraft,
        sleepDayOffset: dailySleepDayOffsetDraft,
      });
      return;
    }

    if (event.eventType === "love" && isFutureDateTime(nextSelectedDate, selectedTimeDraft)) {
      setApplyError("아직 오지 않은 시간은 사랑 카드로 저장할 수 없어요.");
      return;
    }

    if (event.countMode === "down" && !isFutureDateTime(nextSelectedDate, selectedTimeDraft)) {
      window.alert("이미 지난 시간입니다.");
      setApplyError("이미 지난 시간은 저장할 수 없어요.");
      return;
    }

    if (event.countMode === "up" && isFutureDateTime(nextSelectedDate, selectedTimeDraft)) {
      setApplyError("아직 오지 않은 시간은 함께한 시간으로 저장할 수 없어요.");
      return;
    }

    setApplyError("");
    onDetailsApply(event.id, {
      title: titleDraft,
      message: messageDraft,
      selectedDate: nextSelectedDate,
      selectedTime: selectedTimeDraft,
    });
  };

  return (
    <section className="edit-content" aria-label={`${event.title} 수정`}>
      <div className="love-edit-form">
        <CardPresentationEditSection
          commonFeatureIds={commonFeatureIds}
          event={event}
          isActive={isActive}
          previewEvent={previewEvent}
          onPresentationChange={onPresentationChange}
          onPhotoEditOpen={onPhotoEditOpen}
        />

        {hasFeature(commonFeatureIds, "cardText") ? (
          <CardTextEditField
            counterAriaLabel={`${categoryDefinition.editCopy.titleLabel} 글자 수 ${titleDraft.length}/${SECOND_CARD_TITLE_MAX_LENGTH}`}
            inputRef={setTitleTextAreaRef}
            label={categoryDefinition.editCopy.titleLabel}
            maxLength={SECOND_CARD_TITLE_MAX_LENGTH}
            value={titleDraft}
            onChange={setTitleDraft}
          />
        ) : null}

        {hasFeature(commonFeatureIds, "dateTime") ? (
          <DateTimeEditField
            isActive={isActive}
            label={categoryDefinition.editCopy.dateTimeLabel}
            minDate={event.countMode === "down" ? countdownMinDate : null}
            selectedDate={selectedDateDraft}
            selectedTime={selectedTimeDraft}
            onSelectedDateChange={(nextDate) => {
              setApplyError("");
              setSelectedDateDraft(nextDate);
            }}
            onSelectedTimeChange={(nextTime) => {
              setApplyError("");
              setSelectedTimeDraft(nextTime);
            }}
          />
        ) : null}

        {event.eventType === "daily" ? (
          <DailyTimeEditField
            isActive={isActive}
            sleepDayOffset={dailySleepDayOffsetDraft}
            sleepTime={dailySleepTimeDraft}
            wakeTime={selectedTimeDraft}
            onSleepTimeChange={(nextTime, nextDayOffset) => {
              setApplyError("");
              setDailySleepTimeDraft(nextTime);
              setDailySleepDayOffsetDraft(nextDayOffset);
            }}
            onWakeTimeChange={(nextTime) => {
              setApplyError("");
              setSelectedTimeDraft(nextTime);
            }}
          />
        ) : null}

        {hasFeature(commonFeatureIds, "cardText") ? (
          <CardTextEditField
            counterAriaLabel={`${categoryDefinition.editCopy.messageLabel} 글자 수 ${messageDraft.length}/${SECOND_CARD_MESSAGE_MAX_LENGTH}`}
            inputRef={setMessageTextAreaRef}
            label={categoryDefinition.editCopy.messageLabel}
            maxLength={SECOND_CARD_MESSAGE_MAX_LENGTH}
            value={messageDraft}
            onChange={setMessageDraft}
          />
        ) : null}

        <CategoryEditExtension categoryDefinition={categoryDefinition} />

        {applyError ? (
          <p className="love-edit-apply-error" role="alert">
            {applyError}
          </p>
        ) : null}
        <button className="love-edit-apply-button" type="button" disabled={!isActive} onClick={applyLoveDetails}>
          적용
        </button>
      </div>
    </section>
  );
}

function PhotoEditPage({
  event,
  isActive,
  onApply,
}: {
  event: SavedEvent;
  isActive: boolean;
  onApply: (eventId: string, backgroundPhoto: CardBackgroundPhoto | null) => void;
}) {
  return <LovePhotoEdit event={event} isActive={isActive} onApply={onApply} />;
}

function LovePhotoEdit({
  event,
  isActive,
  onApply,
}: {
  event: SavedEvent;
  isActive: boolean;
  onApply: (eventId: string, backgroundPhoto: CardBackgroundPhoto | null) => void;
}) {
  const [backgroundPhotoDraft, setBackgroundPhotoDraft] = useState<CardBackgroundPhoto | null>(
    event.backgroundPhoto ?? null,
  );

  useEffect(() => {
    setBackgroundPhotoDraft(event.backgroundPhoto ?? null);
  }, [event]);

  return (
    <section className="photo-edit-content" aria-label={`${event.title} 배경 사진 수정`}>
      <BackgroundPhotoEditor
        draftPhoto={backgroundPhotoDraft}
        isInteractive={isActive}
        onApply={(photo) => onApply(event.id, photo)}
        onDraftPhotoChange={setBackgroundPhotoDraft}
      />
    </section>
  );
}

function App() {
  const [initialNavigationState] = useState(() => getInitialNavigationState());
  const [currentPage, setCurrentPage] = useState<AppPage>(initialNavigationState.page);
  const [createSessionKey, setCreateSessionKey] = useState(0);
  const [createInitialCategoryId, setCreateInitialCategoryId] = useState<EventCategoryId | null>(null);
  const [createReturnNavigation, setCreateReturnNavigation] = useState<DSecondNavigationState>({
    page: "home",
    selectedEventId: null,
  });
  const [isAddActionModalOpen, setIsAddActionModalOpen] = useState(false);
  const [addActionModalMode, setAddActionModalMode] = useState<AddActionModalMode>("choice");
  const [addActionModalAnchor, setAddActionModalAnchor] = useState<AddActionModalAnchor>("card");
  const [shareCodeDraft, setShareCodeDraft] = useState("");
  const [shareCodeError, setShareCodeError] = useState("");
  const [isSaveOverlayVisible, setIsSaveOverlayVisible] = useState(false);
  const [isVideoCaptureInProgress, setIsVideoCaptureInProgress] = useState(false);
  const [videoCaptureProgress, setVideoCaptureProgress] = useState(0);
  const [savedLoveEvents, setSavedLoveEvents] = useState<SavedEvent[]>(() => loadSavedLoveEvents());
  const [activeStatusBarEventId, setActiveStatusBarEventId] = useState<string | null>(() => loadActiveStatusBarEventId());
  const [isPhotoStoreHydrated, setIsPhotoStoreHydrated] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(initialNavigationState.selectedEventId);
  const currentPageRef = useRef(currentPage);
  const savedLoveEventsRef = useRef(savedLoveEvents);
  const isAddActionModalOpenRef = useRef(isAddActionModalOpen);
  const isSaveOverlayVisibleRef = useRef(isSaveOverlayVisible);
  const isVideoCaptureInProgressRef = useRef(isVideoCaptureInProgress);
  const handleAndroidBackButtonRef = useRef<() => void>(() => {});
  const selectedEvent = savedLoveEvents.find((event) => event.id === selectedEventId) ?? null;
  const isCreatePage = currentPage === "create";
  const isDetailPage = currentPage === "detail" && Boolean(selectedEvent);
  const isEditPage = currentPage === "edit" && Boolean(selectedEvent);
  const isPhotoEditPage = currentPage === "photoEdit" && Boolean(selectedEvent);
  const isHomePage = currentPage === "home";

  currentPageRef.current = currentPage;
  savedLoveEventsRef.current = savedLoveEvents;
  isAddActionModalOpenRef.current = isAddActionModalOpen;
  isSaveOverlayVisibleRef.current = isSaveOverlayVisible;
  isVideoCaptureInProgressRef.current = isVideoCaptureInProgress;

  useEffect(() => {
    replaceHistoryPage(initialNavigationState.page, initialNavigationState.selectedEventId);

    const handlePopState = (event: PopStateEvent) => {
      const nextNavigationState = getNavigationStateFromHistoryState(event.state);

      if (nextNavigationState.page === "create") {
        setCreateSessionKey((currentKey) => currentKey + 1);
      }

      setSelectedEventId(nextNavigationState.selectedEventId);
      setCurrentPage(nextNavigationState.page);
    };

    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    saveSavedLoveEvents(savedLoveEvents);
  }, [savedLoveEvents]);

  useEffect(() => {
    saveActiveStatusBarEventId(activeStatusBarEventId);
  }, [activeStatusBarEventId]);

  useEffect(() => {
    if (!activeStatusBarEventId || savedLoveEvents.some((event) => event.id === activeStatusBarEventId)) {
      return;
    }

    setActiveStatusBarEventId(null);
  }, [activeStatusBarEventId, savedLoveEvents]);

  useEffect(() => {
    let isCancelled = false;

    void loadLoveEventBackgroundPhotos(savedLoveEvents.map((event) => event.id)).then((photosByEventId) => {
      if (isCancelled) {
        return;
      }

      if (photosByEventId.size > 0) {
        setSavedLoveEvents((currentEvents) =>
          currentEvents.map((event) => {
            const backgroundPhoto = photosByEventId.get(event.id);

            return backgroundPhoto ? { ...event, backgroundPhoto } : event;
          }),
        );
      }

      setIsPhotoStoreHydrated(true);
    });

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isPhotoStoreHydrated) {
      return;
    }

    void saveLoveEventBackgroundPhotos(savedLoveEvents);
  }, [isPhotoStoreHydrated, savedLoveEvents]);

  useEffect(() => {
    saveNavigationSessionState(currentPage, selectedEventId);
  }, [currentPage, selectedEventId]);

  const syncActiveStatusBarCard = useCallback(async () => {
    if (Capacitor.getPlatform() !== "android") {
      return;
    }

    try {
      const activeStatus = await StatusBarCard.getActive();
      const eventId = activeStatus.active && typeof activeStatus.eventId === "string" ? activeStatus.eventId : null;

      if (eventId && savedLoveEventsRef.current.some((event) => event.id === eventId)) {
        setActiveStatusBarEventId(eventId);
        return;
      }

      setActiveStatusBarEventId(null);

      if (eventId) {
        void StatusBarCard.clear({ eventId });
      }
    } catch {
      // Native status sync is best-effort. The local UI state still keeps the menu usable.
    }
  }, []);

  const openStatusBarEventDetail = useCallback(async () => {
    if (Capacitor.getPlatform() !== "android") {
      return;
    }

    try {
      const openEvent = await StatusBarCard.consumeOpenEvent();
      const eventId = typeof openEvent.eventId === "string" ? openEvent.eventId : "";

      if (!eventId || !savedLoveEventsRef.current.some((event) => event.id === eventId)) {
        return;
      }

      setIsAddActionModalOpen(false);
      setIsSaveOverlayVisible(false);
      setCreateSessionKey((currentKey) => currentKey + 1);
      setSelectedEventId(eventId);
      setCurrentPage("detail");
      replaceHistoryPage("detail", eventId);
    } catch {
      // Notification-open navigation is a convenience. The app remains usable if it fails.
    }
  }, []);

  useEffect(() => {
    void openStatusBarEventDetail();
  }, [openStatusBarEventDetail, savedLoveEvents]);

  useEffect(() => {
    void syncActiveStatusBarCard();
  }, [syncActiveStatusBarCard, savedLoveEvents]);

  useEffect(() => {
    if (!isVideoCaptureInProgress) {
      setVideoCaptureProgress(0);
      return;
    }

    let animationFrameId = 0;
    const startedAt = performance.now();

    const updateProgress = (timestamp: number) => {
      const elapsedRatio = clampNumber((timestamp - startedAt) / VIDEO_CAPTURE_PROGRESS_ESTIMATED_MS, 0, 1);
      const easedRatio = 1 - Math.pow(1 - elapsedRatio, 2.4);

      setVideoCaptureProgress(Math.min(VIDEO_CAPTURE_PROGRESS_MAX, Math.round(easedRatio * 100)));
      animationFrameId = window.requestAnimationFrame(updateProgress);
    };

    setVideoCaptureProgress(3);
    animationFrameId = window.requestAnimationFrame(updateProgress);

    return () => window.cancelAnimationFrame(animationFrameId);
  }, [isVideoCaptureInProgress]);

  useEffect(() => {
    let animationFrameId = 0;
    const scheduleHorizontalLock = () => {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = window.requestAnimationFrame(lockHorizontalScroll);
    };

    lockHorizontalScroll();
    window.addEventListener("scroll", scheduleHorizontalLock, { passive: true });
    document.addEventListener("scroll", scheduleHorizontalLock, { capture: true, passive: true });
    document.addEventListener("focusin", scheduleHorizontalLock);
    document.addEventListener("input", scheduleHorizontalLock);
    window.visualViewport?.addEventListener("scroll", scheduleHorizontalLock);
    window.visualViewport?.addEventListener("resize", scheduleHorizontalLock);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("scroll", scheduleHorizontalLock);
      document.removeEventListener("scroll", scheduleHorizontalLock, { capture: true });
      document.removeEventListener("focusin", scheduleHorizontalLock);
      document.removeEventListener("input", scheduleHorizontalLock);
      window.visualViewport?.removeEventListener("scroll", scheduleHorizontalLock);
      window.visualViewport?.removeEventListener("resize", scheduleHorizontalLock);
    };
  }, []);

  useEffect(() => {
    lockHorizontalScroll();

    const pageScrollResetId = window.requestAnimationFrame(() => {
      const activePage = document.querySelector<HTMLElement>(".app-page.is-active");

      activePage?.scrollTo({ top: 0, left: 0 });
    });

    return () => window.cancelAnimationFrame(pageScrollResetId);
  }, [currentPage]);

  useEffect(() => {
    if ((currentPage !== "detail" && currentPage !== "edit" && currentPage !== "photoEdit") || selectedEvent) {
      return;
    }

    const fallbackTimerId = window.setTimeout(() => {
      setSelectedEventId(null);
      setCurrentPage("home");
      replaceHistoryPage("home");
    }, 150);

    return () => window.clearTimeout(fallbackTimerId);
  }, [currentPage, selectedEvent]);

  const moveSavedFlowHome = () => {
    setSelectedEventId(null);
    setCurrentPage("home");
    replaceHistoryPage("home");
  };

  const finishSaveOverlay = () => {
    moveSavedFlowHome();
    setIsSaveOverlayVisible(false);
  };

  const finishSavedEventFlow = (eventType: SaveEventInput["eventType"]) => {
    if (eventType === "love") {
      setIsSaveOverlayVisible(true);
      return;
    }

    // Future ad handoff point for non-love D-Day categories.
    moveSavedFlowHome();
  };

  useEffect(() => {
    if (!isSaveOverlayVisible) {
      return;
    }

    const homeSwapTimerId = window.setTimeout(() => {
      moveSavedFlowHome();
    }, SAVE_OVERLAY_HOME_SWAP_DELAY_MS);

    const hideTimerId = window.setTimeout(() => {
      finishSaveOverlay();
    }, SAVE_OVERLAY_DURATION_MS);

    return () => {
      window.clearTimeout(homeSwapTimerId);
      window.clearTimeout(hideTimerId);
    };
  }, [isSaveOverlayVisible]);

  const openCreatePage = (
    initialCategoryId: EventCategoryId | null = null,
    returnNavigation: DSecondNavigationState = {
      page: "home",
      selectedEventId: null,
    },
  ) => {
    setIsAddActionModalOpen(false);
    setCreateInitialCategoryId(initialCategoryId);
    setCreateReturnNavigation(returnNavigation);
    setCreateSessionKey((currentKey) => currentKey + 1);
    setSelectedEventId(null);
    setCurrentPage("create");

    if (getHistoryPage() !== "create") {
      pushHistoryPage("create");
    }
  };

  const openPromiseCreatePageFromDetail = (returnEventId: string) => {
    openCreatePage("promise", {
      page: "detail",
      selectedEventId: returnEventId,
    });
  };

  const openAddActionModal = (anchor: AddActionModalAnchor) => {
    setAddActionModalAnchor(anchor);
    setAddActionModalMode("choice");
    setShareCodeDraft("");
    setShareCodeError("");
    setIsAddActionModalOpen(true);
  };

  const closeAddActionModal = () => {
    setIsAddActionModalOpen(false);
    setAddActionModalMode("choice");
    setShareCodeDraft("");
    setShareCodeError("");
  };

  const changeAddActionModalMode = (mode: AddActionModalMode) => {
    setAddActionModalMode(mode);
    setShareCodeError("");
  };

  const importLoveEventFromShareCode = () => {
    const importedLoveEventInput = parseLoveCardShareCode(shareCodeDraft);

    if (!importedLoveEventInput) {
      setShareCodeError("코드를 확인해주세요.");
      return;
    }

    setSavedLoveEvents((currentEvents) => [createImportedEvent(importedLoveEventInput), ...currentEvents]);
    closeAddActionModal();
  };

  const closeCreatePage = () => {
    if (
      createReturnNavigation.page === "detail" &&
      createReturnNavigation.selectedEventId &&
      savedLoveEventsRef.current.some((event) => event.id === createReturnNavigation.selectedEventId)
    ) {
      setSelectedEventId(createReturnNavigation.selectedEventId);
      setCurrentPage("detail");
      replaceHistoryPage("detail", createReturnNavigation.selectedEventId);
      return;
    }

    setSelectedEventId(null);
    setCurrentPage("home");
    replaceHistoryPage("home");
  };

  const saveLoveEvent = (eventInput: SaveEventInput) => {
    setSavedLoveEvents((currentEvents) => [createSavedEvent(eventInput), ...currentEvents]);
    finishSavedEventFlow(eventInput.eventType);
  };

  const reorderSavedEvent = useCallback((eventId: string, nextIndex: number) => {
    setSavedLoveEvents((currentEvents) => {
      const currentIndex = currentEvents.findIndex((event) => event.id === eventId);

      if (currentIndex < 0 || currentIndex === nextIndex) {
        return currentEvents;
      }

      const nextEvents = [...currentEvents];
      const [movedEvent] = nextEvents.splice(currentIndex, 1);
      nextEvents.splice(clampNumber(nextIndex, 0, nextEvents.length), 0, movedEvent);

      return nextEvents;
    });
  }, []);

  const copyLoveCardShareCode = async (event: SavedEvent) => {
    try {
      await copyTextToClipboard(createLoveCardShareCode(event));
      return true;
    } catch {
      return false;
    }
  };

  const captureLoveCardImage = async (event: SavedEvent) => {
    try {
      await saveLoveCardCaptureImage(event);
      return true;
    } catch {
      return false;
    }
  };

  const captureLoveCardVideo = async (event: SavedEvent) => {
    setIsVideoCaptureInProgress(true);
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });

    try {
      await saveLoveCardCaptureVideo(event);
      return true;
    } catch {
      return false;
    } finally {
      setIsVideoCaptureInProgress(false);
    }
  };

  const createLoveStatusBarCard = async (event: SavedEvent, preventDismiss: boolean) => {
    if (Capacitor.getPlatform() !== "android") {
      return false;
    }

    try {
      const permissionStatus = await StatusBarCard.checkPermissions();
      const ensuredPermissionStatus =
        permissionStatus.notifications === "granted" ? permissionStatus : await StatusBarCard.requestPermissions();

      if (ensuredPermissionStatus.notifications !== "granted") {
        return false;
      }

      const textDefaults = getEventTextDefaults(event.eventType);
      const result = await StatusBarCard.show({
        eventId: event.id,
        eventType: event.eventType,
        countMode: event.countMode,
        title: normalizeCardText(event.title, textDefaults.title, SECOND_CARD_TITLE_MAX_LENGTH),
        selectedYear: event.selectedDate.year,
        selectedMonth: event.selectedDate.month,
        selectedDay: event.selectedDate.day,
        preventDismiss,
      });

      if (result.active) {
        setActiveStatusBarEventId(result.eventId ?? event.id);
      }

      return result.active;
    } catch {
      return false;
    }
  };

  const clearLoveStatusBarCard = async (eventId: string) => {
    if (Capacitor.getPlatform() !== "android") {
      return false;
    }

    try {
      const result = await StatusBarCard.clear({ eventId });
      const nextActiveEventId = result.active && result.eventId ? result.eventId : null;

      setActiveStatusBarEventId(nextActiveEventId);

      return !result.active;
    } catch {
      // Clearing status bar cards is best-effort when deleting local cards.
      return false;
    }
  };

  const openEventDetail = (eventId: string) => {
    setSelectedEventId(eventId);
    setCurrentPage("detail");

    if (getHistoryPage() !== "detail" || getHistorySelectedEventId() !== eventId) {
      pushHistoryPage("detail", eventId);
    }
  };

  const closeDetailPage = () => {
    setSelectedEventId(null);
    setCurrentPage("home");
    replaceHistoryPage("home");
  };

  const deleteSavedEvent = (eventId: string) => {
    setSavedLoveEvents((currentEvents) => currentEvents.filter((event) => event.id !== eventId));
    void clearLoveStatusBarCard(eventId);
    setSelectedEventId(null);
    setCurrentPage("home");
    replaceHistoryPage("home");
  };

  const updateLoveEventBackgroundPhoto = (eventId: string, backgroundPhoto: CardBackgroundPhoto | null) => {
    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) => {
        if (event.id !== eventId) {
          return event;
        }

        if (!backgroundPhoto) {
          const eventWithoutBackgroundPhoto = { ...event };
          delete eventWithoutBackgroundPhoto.backgroundPhoto;

          return eventWithoutBackgroundPhoto;
        }

        return {
          ...event,
          backgroundPhoto,
        };
      }),
    );
  };

  const applyLoveEventBackgroundPhoto = (eventId: string, backgroundPhoto: CardBackgroundPhoto | null) => {
    updateLoveEventBackgroundPhoto(eventId, backgroundPhoto);
    closePhotoEditPage();
  };

  const updateLoveEventPresentation = (eventId: string, presentationInput: LoveCardPresentationInput) => {
    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) =>
        event.id === eventId
          ? {
              ...event,
              textOffsetY:
                presentationInput.textOffsetY === undefined
                  ? event.textOffsetY
                  : normalizeCardTextOffsetY(presentationInput.textOffsetY),
              backgroundDimOpacity:
                presentationInput.backgroundDimOpacity === undefined
                  ? event.backgroundDimOpacity
                  : normalizeCardBackgroundDimOpacity(presentationInput.backgroundDimOpacity),
            }
          : event,
      ),
    );
  };

  const updateLoveEventDetails = (eventId: string, eventInput: EventDetailsUpdateInput) => {
    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) =>
        event.id === eventId
          ? {
              ...event,
              title: normalizeCardText(
                eventInput.title,
                getEventTextDefaults(event.eventType).title,
                SECOND_CARD_TITLE_MAX_LENGTH,
              ),
              message: normalizeCardText(
                eventInput.message,
                getEventTextDefaults(event.eventType).message,
                SECOND_CARD_MESSAGE_MAX_LENGTH,
              ),
              selectedDate: { ...eventInput.selectedDate },
              selectedTime: { ...eventInput.selectedTime },
              ...(event.eventType === "daily" && eventInput.sleepTime
                ? {
                    sleepTime: { ...eventInput.sleepTime },
                    sleepDayOffset: eventInput.sleepDayOffset ?? event.sleepDayOffset,
                  }
                : {}),
            }
          : event,
      ),
    );
  };

  const updatePromiseDetails = (eventId: string, promiseDetails: PromiseDetailFields) => {
    const normalizedDetails = normalizePromiseDetailFields(promiseDetails);

    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) =>
        event.id === eventId && event.eventType === "promise"
          ? {
              ...event,
              promiseDetails: normalizedDetails,
            }
          : event,
      ),
    );
  };

  const addExamFocusDuration = useCallback((eventId: string, durationMs: number) => {
    if (durationMs <= 0) {
      return;
    }

    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) =>
        event.id === eventId && event.eventType === "exam"
          ? {
              ...event,
              focusDurationMs: Math.max(0, event.focusDurationMs + Math.round(durationMs)),
            }
          : event,
      ),
    );
  }, []);

  const resetExamFocusDuration = useCallback((eventId: string) => {
    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) =>
        event.id === eventId && event.eventType === "exam"
          ? {
              ...event,
              focusDurationMs: 0,
            }
          : event,
      ),
    );
  }, []);

  const resetEventStartTime = (eventId: string) => {
    const nowDateTime = new Date();
    const selectedDate = getDatePartsFromDate(nowDateTime);
    const selectedTime = getTimePartsFromDate(nowDateTime);

    setSavedLoveEvents((currentEvents) =>
      currentEvents.map((event) => {
        if (event.id !== eventId) {
          return event;
        }

        if (event.eventType === "abstinence") {
          const currentRecordDayCount = getLoveSecondMetrics(event.selectedDate, event.selectedTime, nowDateTime).dayCount;

          return {
            ...event,
            selectedDate,
            selectedTime,
            bestRecordDayCount: Math.max(event.bestRecordDayCount, currentRecordDayCount),
            resetCount: event.resetCount + 1,
          };
        }

        return {
          ...event,
          selectedDate,
          selectedTime,
        };
      }),
    );
  };

  const returnToEventDetailFromEdit = (eventId: string) => {
    setSelectedEventId(eventId);
    setCurrentPage("detail");
    replaceHistoryPage("detail", eventId);
  };

  const applyLoveEventDetails = (eventId: string, eventInput: EventDetailsUpdateInput) => {
    updateLoveEventDetails(eventId, eventInput);
    returnToEventDetailFromEdit(eventId);
  };

  const openEventEdit = (eventId: string) => {
    setSelectedEventId(eventId);
    setCurrentPage("edit");

    if (getHistoryPage() !== "edit" || getHistorySelectedEventId() !== eventId) {
      pushHistoryPage("edit", eventId);
    }
  };

  const openPhotoEditPage = (eventId: string) => {
    setSelectedEventId(eventId);
    setCurrentPage("photoEdit");

    if (getHistoryPage() !== "photoEdit" || getHistorySelectedEventId() !== eventId) {
      pushHistoryPage("photoEdit", eventId);
    }
  };

  const closePhotoEditPage = () => {
    if (!selectedEventId) {
      setCurrentPage("home");
      replaceHistoryPage("home");
      return;
    }

    setCurrentPage("edit");
    replaceHistoryPage("edit", selectedEventId);
  };

  const closeEditPage = () => {
    if (!selectedEventId) {
      setCurrentPage("home");
      replaceHistoryPage("home");
      return;
    }

    setCurrentPage("detail");
    replaceHistoryPage("detail", selectedEventId);
  };

  handleAndroidBackButtonRef.current = () => {
    if (isVideoCaptureInProgressRef.current) {
      return;
    }

    if (isSaveOverlayVisibleRef.current) {
      finishSaveOverlay();
      return;
    }

    if (isAddActionModalOpenRef.current) {
      closeAddActionModal();
      return;
    }

    switch (currentPageRef.current) {
      case "photoEdit":
        closePhotoEditPage();
        return;
      case "edit":
        closeEditPage();
        return;
      case "detail":
        closeDetailPage();
        return;
      case "create":
        closeCreatePage();
        return;
      case "home":
      default:
        void CapacitorApp.exitApp();
    }
  };

  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") {
      return;
    }

    const resumeListener = CapacitorApp.addListener("resume", () => {
      void openStatusBarEventDetail();
      void syncActiveStatusBarCard();
    });
    const backButtonListener = CapacitorApp.addListener("backButton", () => {
      handleAndroidBackButtonRef.current();
    });

    return () => {
      void resumeListener.then((listenerHandle) => listenerHandle.remove());
      void backButtonListener.then((listenerHandle) => listenerHandle.remove());
    };
  }, [openStatusBarEventDetail, syncActiveStatusBarCard]);

  return (
    <main className="app-viewport" aria-label="D-Second">
      <section
        className={`app-page home-page ${isHomePage ? "is-active" : "is-left"}`}
        aria-label="D-Second home"
        aria-hidden={!isHomePage}
      >
        <header className="app-header">
          <h1>D-Second</h1>
        </header>
        <div className="header-divider" aria-hidden="true" />
        <section className="home-content" aria-label="저장된 시간">
          {savedLoveEvents.length > 0 ? (
            <HomeCardList
              events={savedLoveEvents}
              isInteractive={isHomePage}
              onDelete={deleteSavedEvent}
              onOpen={openEventDetail}
              onReorder={reorderSavedEvent}
            />
          ) : (
            <EmptyHomeCard isInteractive={isHomePage} onCreate={() => openAddActionModal("card")} />
          )}
        </section>
      </section>
      {isHomePage ? (
        <button
          className="add-button"
          type="button"
          aria-label="디데이 추가"
          onClick={() => openAddActionModal("button")}
        >
          <span aria-hidden="true">+</span>
        </button>
      ) : null}

      <section
        className={`app-page create-page ${isCreatePage ? "is-active" : "is-right"}`}
        aria-label="D-Second create"
        aria-hidden={!isCreatePage}
      >
        <header className="create-header">
          <button
            className="back-button"
            type="button"
            aria-label="뒤로가기"
            tabIndex={isCreatePage ? 0 : -1}
            onClick={closeCreatePage}
          >
            <span aria-hidden="true">&lt;</span>
          </button>
          <h1 className="create-title">어떤 시간을 기억할까요?</h1>
        </header>
        <div className="header-divider" aria-hidden="true" />
        <section className="create-content" aria-labelledby="category-section-title">
          <h2 className="section-title" id="category-section-title">
            어떤 의미의 시간인가요?
          </h2>
          <CategorySlotPreview
            key={createSessionKey}
            initialCategoryId={createInitialCategoryId}
            isInteractive={isCreatePage}
            onSaveLoveEvent={saveLoveEvent}
          />
        </section>
      </section>
      <section
        className={`app-page detail-page ${isDetailPage ? "is-active" : isEditPage || isPhotoEditPage ? "is-left" : "is-right"}`}
        aria-label="D-Second detail"
        aria-hidden={!isDetailPage}
      >
        <header className="detail-header">
          <button
            className="back-button"
            type="button"
            aria-label="뒤로가기"
            tabIndex={isDetailPage ? 0 : -1}
            onClick={closeDetailPage}
          >
            <span aria-hidden="true">&lt;</span>
          </button>
          <h1 className="detail-title">D-Second</h1>
        </header>
        <div className="header-divider" aria-hidden="true" />
        {selectedEvent ? (
          <EventDetailPage
            activeStatusBarEventId={activeStatusBarEventId}
            event={selectedEvent}
            onCaptureImage={captureLoveCardImage}
            onCaptureVideo={captureLoveCardVideo}
            onClearStatusBar={clearLoveStatusBarCard}
            onCreateStatusBar={createLoveStatusBarCard}
            onDelete={deleteSavedEvent}
            onEdit={openEventEdit}
            onExamFocusDurationAdd={addExamFocusDuration}
            onExamFocusDurationReset={resetExamFocusDuration}
            onPromiseDetailsSave={updatePromiseDetails}
            onPromiseQuickCreate={openPromiseCreatePageFromDetail}
            onResetStartTime={resetEventStartTime}
            onShareCode={copyLoveCardShareCode}
          />
        ) : null}
      </section>
      <section
        className={`app-page edit-page ${isEditPage ? "is-active" : isPhotoEditPage ? "is-left" : "is-right"}`}
        aria-label="D-Second edit"
        aria-hidden={!isEditPage}
      >
        <header className="edit-header">
          <button
            className="back-button"
            type="button"
            aria-label="뒤로가기"
            tabIndex={isEditPage ? 0 : -1}
            onClick={closeEditPage}
          >
            <span aria-hidden="true">&lt;</span>
          </button>
          <h1 className="edit-title">수정하기</h1>
        </header>
        <div className="header-divider" aria-hidden="true" />
        {isEditPage && selectedEvent ? (
          <EventEditPage
            event={selectedEvent}
            isActive={isEditPage}
            onDetailsApply={applyLoveEventDetails}
            onPresentationChange={updateLoveEventPresentation}
            onPhotoEditOpen={openPhotoEditPage}
          />
        ) : null}
      </section>
      <section
        className={`app-page photo-edit-page ${isPhotoEditPage ? "is-active" : "is-right"}`}
        aria-label="D-Second photo edit"
        aria-hidden={!isPhotoEditPage}
      >
        <header className="photo-edit-header">
          <button
            className="back-button"
            type="button"
            aria-label="뒤로가기"
            tabIndex={isPhotoEditPage ? 0 : -1}
            onClick={closePhotoEditPage}
          >
            <span aria-hidden="true">&lt;</span>
          </button>
          <h1 className="photo-edit-title">사진 위치 조정</h1>
        </header>
        <div className="header-divider" aria-hidden="true" />
        {isPhotoEditPage && selectedEvent ? (
          <PhotoEditPage event={selectedEvent} isActive={isPhotoEditPage} onApply={applyLoveEventBackgroundPhoto} />
        ) : null}
      </section>
      {isSaveOverlayVisible ? (
        <button
          className="save-transition-overlay"
          type="button"
          aria-label="저장 완료 화면 건너뛰기"
          aria-live="polite"
          onClick={finishSaveOverlay}
        >
          <p>{SAVE_OVERLAY_MESSAGE}</p>
        </button>
      ) : null}
      {isAddActionModalOpen ? (
        <AddActionModal
          anchor={addActionModalAnchor}
          mode={addActionModalMode}
          shareCodeDraft={shareCodeDraft}
          shareCodeError={shareCodeError}
          onClose={closeAddActionModal}
          onCreate={() => openCreatePage()}
          onImportShareCode={importLoveEventFromShareCode}
          onModeChange={changeAddActionModalMode}
          onShareCodeChange={(value) => {
            setShareCodeDraft(value);
            setShareCodeError("");
          }}
        />
      ) : null}
      {isVideoCaptureInProgress ? (
        <div className="video-capture-overlay" role="status" aria-live="polite">
          <div className="video-capture-overlay__content">
            <p>영상을 만드는 중</p>
            <span>잠시만 기다려주세요</span>
            <div className="video-capture-progress" aria-hidden="true">
              <span style={{ transform: `scaleX(${videoCaptureProgress / 100})` }} />
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

export default App;
