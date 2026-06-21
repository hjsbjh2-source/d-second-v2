export type AppPage = "home" | "create" | "detail" | "edit" | "photoEdit";
export type AddActionModalMode = "choice" | "shareCode";
export type AddActionModalAnchor = "card" | "button";
export type DatePickerPanel = "wheel" | "calendar" | null;

export type DateParts = {
  year: number;
  month: number;
  day: number;
};

export type TimeParts = {
  hour: number;
  minute: number;
  second: number;
};

export type DSecondHistoryState = {
  dSecondPage?: AppPage;
  selectedEventId?: string;
};

export type DSecondNavigationState = {
  page: AppPage;
  selectedEventId: string | null;
};

export type CalendarDay = {
  dateParts: DateParts;
  key: string;
  dayNumber: number;
  isCurrentMonth: boolean;
};

export type LoveSecondMetrics = {
  elapsedMilliseconds: number;
  dayCount: number;
};

export type PromiseSecondMetrics = {
  remainingMilliseconds: number;
  elapsedAfterTargetMilliseconds: number;
  dayDifference: number;
  isPastTarget: boolean;
};

export type BackgroundPhotoCrop = {
  zoom: number;
  x: number;
  y: number;
};

export type TouchPoint = {
  clientX: number;
  clientY: number;
};

export type PinchGestureState = {
  startDistance: number;
  startCenterX: number;
  startCenterY: number;
  startCrop: BackgroundPhotoCrop;
  startOffsetX: number;
  startOffsetY: number;
};

export type CardBackgroundPhoto = {
  sourceType: "local-data-url";
  dataUrl: string;
  crop: BackgroundPhotoCrop;
};

export type EventCategoryId =
  | "love"
  | "exam"
  | "pet"
  | "fandom"
  | "abstinence"
  | "travel"
  | "military"
  | "daily"
  | "custom"
  | "promise"
  | "solo"
  | "performance"
  | "sports"
  | "friendship"
  | "birthday"
  | "death"
  | "yearLeft"
  | "goal"
  | "hobby"
  | "diet"
  | "payday"
  | "cardPayment"
  | "graduation"
  | "vacation";
export type SavedEventCountMode = "up" | "down";
export type FandomEventMode = "debut" | "comeback" | "fanSince";
export type AbstinenceEventMode = "sober" | "smokeFree";
export type DailySleepDayOffset = 0 | 1;
export type SimpleEventCategoryId =
  | "travel"
  | "military"
  | "solo"
  | "performance"
  | "sports"
  | "friendship"
  | "birthday"
  | "death"
  | "yearLeft"
  | "goal"
  | "hobby"
  | "diet"
  | "payday"
  | "cardPayment"
  | "graduation"
  | "vacation";

export type SaveBaseEventInput = {
  title: string;
  message: string;
  selectedDate: DateParts;
  selectedTime: TimeParts;
  countMode?: SavedEventCountMode;
};

export type PromiseDetailFields = {
  when: string;
  where: string;
  withWhom: string;
  memo: string;
};

export type SaveLoveEventInput = SaveBaseEventInput;
export type SaveCustomEventInput = SaveBaseEventInput;
export type SaveSimpleEventInput = SaveBaseEventInput & {
  eventType: SimpleEventCategoryId;
};
export type SaveDailyEventInput = SaveBaseEventInput & {
  sleepTime: TimeParts;
  sleepDayOffset: DailySleepDayOffset;
};
export type SaveExamEventInput = SaveBaseEventInput & {
  focusDurationMs?: number;
};
export type SavePetEventInput = SaveBaseEventInput;
export type SaveFandomEventInput = SaveBaseEventInput & {
  fandomMode: FandomEventMode;
  countMode: SavedEventCountMode;
};
export type SaveAbstinenceEventInput = SaveBaseEventInput & {
  abstinenceMode: AbstinenceEventMode;
  bestRecordDayCount?: number;
  resetCount?: number;
};
export type SavePromiseEventInput = SaveBaseEventInput & {
  promiseDetails?: PromiseDetailFields;
};
export type SaveEventInput =
  | (SaveLoveEventInput & {
      eventType: "love";
    })
  | (SaveCustomEventInput & {
      eventType: "custom";
    })
  | (SaveDailyEventInput & {
      eventType: "daily";
    })
  | (SaveExamEventInput & {
      eventType: "exam";
    })
  | (SavePetEventInput & {
      eventType: "pet";
    })
  | (SaveFandomEventInput & {
      eventType: "fandom";
    })
  | (SaveAbstinenceEventInput & {
      eventType: "abstinence";
    })
  | (SavePromiseEventInput & {
      eventType: "promise";
    })
  | SaveSimpleEventInput;

export type LoveCardPresentationInput = {
  textOffsetY?: number;
  backgroundDimOpacity?: number;
};

export type SavedBaseEvent = SaveBaseEventInput & {
  id: string;
  eventType: EventCategoryId;
  countMode: SavedEventCountMode;
  backgroundPhoto?: CardBackgroundPhoto;
  textOffsetY: number;
  backgroundDimOpacity: number;
  createdAt: number;
};

export type SavedLoveEvent = SavedBaseEvent & {
  eventType: "love";
};

export type SavedCustomEvent = SavedBaseEvent & {
  eventType: "custom";
};

export type SavedDailyEvent = SavedBaseEvent & {
  eventType: "daily";
  sleepTime: TimeParts;
  sleepDayOffset: DailySleepDayOffset;
};

export type SavedExamEvent = SavedBaseEvent & {
  eventType: "exam";
  focusDurationMs: number;
};

export type SavedPetEvent = SavedBaseEvent & {
  eventType: "pet";
};

export type SavedFandomEvent = SavedBaseEvent & {
  eventType: "fandom";
  fandomMode: FandomEventMode;
};

export type SavedAbstinenceEvent = SavedBaseEvent & {
  eventType: "abstinence";
  abstinenceMode: AbstinenceEventMode;
  bestRecordDayCount: number;
  resetCount: number;
};

export type SavedPromiseEvent = SavedBaseEvent & {
  eventType: "promise";
  promiseDetails: PromiseDetailFields;
};

export type SavedSimpleEvent = SavedBaseEvent & {
  eventType: SimpleEventCategoryId;
};

export type SavedEvent =
  | SavedLoveEvent
  | SavedCustomEvent
  | SavedDailyEvent
  | SavedExamEvent
  | SavedPetEvent
  | SavedFandomEvent
  | SavedAbstinenceEvent
  | SavedPromiseEvent
  | SavedSimpleEvent;

export type SavedLoveEventsStorage = {
  version: number;
  loveEvents: SavedEvent[];
};

export type SharedLoveEventPayload = {
  version: 1;
  eventType: EventCategoryId;
  title: string;
  message: string;
  selectedDate: DateParts;
  selectedTime: TimeParts;
  countMode?: SavedEventCountMode;
  fandomMode?: FandomEventMode;
  abstinenceMode?: AbstinenceEventMode;
  sleepTime?: TimeParts;
  sleepDayOffset?: DailySleepDayOffset;
  bestRecordDayCount?: number;
  resetCount?: number;
  promiseDetails?: PromiseDetailFields;
  focusDurationMs?: number;
  textOffsetY: number;
  backgroundDimOpacity: number;
};

export type ImportedLoveEventInput = SaveBaseEventInput & {
  eventType: EventCategoryId;
  fandomMode?: FandomEventMode;
  abstinenceMode?: AbstinenceEventMode;
  sleepTime?: TimeParts;
  sleepDayOffset?: DailySleepDayOffset;
  bestRecordDayCount?: number;
  resetCount?: number;
  promiseDetails?: PromiseDetailFields;
  focusDurationMs?: number;
  textOffsetY: number;
  backgroundDimOpacity: number;
};
