import type { FeatureId } from "../features/registry";
import type { EventCategoryId, SimpleEventCategoryId } from "../types";

export type CategorySlotId = EventCategoryId | `placeholder-${number}`;
export type CategoryMoreSlotId = "more";

export type CategoryEditCopy = {
  titleLabel: string;
  dateTimeLabel: string;
  messageLabel: string;
  customSettingsTitle: string;
  customSettingsDescription: string;
};

export type CategoryDefinition = {
  id: EventCategoryId;
  label: string;
  icon: string;
  prompt: string;
  slotIndex: number;
  countDirection: "up" | "down";
  className?: string;
  detailFeatureIds: FeatureId[];
  detailBlockFeatureIds: FeatureId[];
  editCommonFeatureIds: FeatureId[];
  editCategoryFeatureIds: FeatureId[];
  editCopy: CategoryEditCopy;
};

export type CategorySlotDefinition =
  | {
      kind: "category";
      category: CategoryDefinition;
    }
  | {
      kind: "placeholder";
      id: CategorySlotId;
      label: string;
    };

function createSimpleCategory(
  id: SimpleEventCategoryId,
  label: string,
  slotIndex: number,
  countDirection: "up" | "down",
  editCopy: Pick<CategoryEditCopy, "titleLabel" | "dateTimeLabel" | "messageLabel">,
): CategoryDefinition {
  return {
    id,
    label,
    icon: "",
    prompt: "",
    slotIndex,
    countDirection,
    className: "category-slot-preview__item--text-only",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      ...editCopy,
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  };
}

export const EVENT_CATEGORIES: CategoryDefinition[] = [
  {
    id: "love",
    label: "사랑",
    icon: "♥",
    prompt: "함께한 첫 순간을 떠올려봐요.",
    slotIndex: 0,
    countDirection: "up",
    className: "category-slot-preview__item--love",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: ["loveMilestoneBlock"],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "첫 문장",
      dateTimeLabel: "처음 만난 날",
      messageLabel: "마지막 문장",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "exam",
    label: "시험",
    icon: "100",
    prompt: "",
    slotIndex: 1,
    countDirection: "down",
    className: "category-slot-preview__item--exam",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: ["examFocusBlock"],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "어떤 시험인가요?",
      dateTimeLabel: "언제인가요?",
      messageLabel: "마지막 문장",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "pet",
    label: "반려동물",
    icon: "",
    prompt: "",
    slotIndex: 2,
    countDirection: "up",
    className: "category-slot-preview__item--pet",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "반려동물 이름",
      dateTimeLabel: "함께한 첫 순간",
      messageLabel: "마지막 문장",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "fandom",
    label: "덕질",
    icon: "",
    prompt: "",
    slotIndex: 3,
    countDirection: "up",
    className: "category-slot-preview__item--fandom",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "첫 문장",
      dateTimeLabel: "기억할 날",
      messageLabel: "마지막 문장",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "abstinence",
    label: "금주/금연",
    icon: "",
    prompt: "",
    slotIndex: 4,
    countDirection: "up",
    className: "category-slot-preview__item--abstinence",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: ["abstinenceRecordBlock", "resetStartTimeBlock"],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "첫 문장",
      dateTimeLabel: "시작한 시간",
      messageLabel: "마지막 문장",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "travel",
    label: "여행",
    icon: "",
    prompt: "",
    slotIndex: 5,
    countDirection: "down",
    className: "category-slot-preview__item--travel",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "어디로 떠나나요?",
      dateTimeLabel: "출발 시간",
      messageLabel: "한줄메모",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "military",
    label: "전역",
    icon: "",
    prompt: "",
    slotIndex: 6,
    countDirection: "down",
    className: "category-slot-preview__item--military",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "전역 문구",
      dateTimeLabel: "전역 시간",
      messageLabel: "한줄메모",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "daily",
    label: "남은 하루",
    icon: "",
    prompt: "",
    slotIndex: 7,
    countDirection: "down",
    className: "category-slot-preview__item--daily",
    detailFeatureIds: ["editEvent", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "첫 문장",
      dateTimeLabel: "",
      messageLabel: "마지막 문장",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "custom",
    label: "직접생성",
    icon: "",
    prompt: "",
    slotIndex: 8,
    countDirection: "up",
    className: "category-slot-preview__item--custom",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: [],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "어떤 시간을 기억할까요?",
      dateTimeLabel: "시간설정",
      messageLabel: "한줄메모",
      customSettingsTitle: "",
      customSettingsDescription: "",
    },
  },
  {
    id: "promise",
    label: "약속잡기",
    icon: "",
    prompt: "약속이 언제인가요?",
    slotIndex: 23,
    countDirection: "down",
    className: "category-slot-preview__item--promise",
    detailFeatureIds: ["editEvent", "statusBarCard", "shareCapture", "shareCode", "deleteEvent"],
    detailBlockFeatureIds: ["promiseDetailsBlock"],
    editCommonFeatureIds: ["cardText", "dateTime", "backgroundPhoto", "textPosition", "backgroundDim"],
    editCategoryFeatureIds: [],
    editCopy: {
      titleLabel: "어떤 약속인가요?",
      dateTimeLabel: "약속 시간",
      messageLabel: "마지막 문장",
      customSettingsTitle: "약속 추가 설정",
      customSettingsDescription: "",
    },
  },
  createSimpleCategory("solo", "솔로", 9, "up", {
    titleLabel: "어떤 솔로의 시간인가요?",
    dateTimeLabel: "시작 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("performance", "공연", 10, "down", {
    titleLabel: "어떤 공연인가요?",
    dateTimeLabel: "공연 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("sports", "경기", 11, "down", {
    titleLabel: "어떤 경기인가요?",
    dateTimeLabel: "경기 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("friendship", "우정", 12, "up", {
    titleLabel: "누구와의 우정인가요?",
    dateTimeLabel: "기억할 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("birthday", "생일", 13, "down", {
    titleLabel: "누구의 생일인가요?",
    dateTimeLabel: "생일 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("death", "죽음", 14, "up", {
    titleLabel: "기억할 이름",
    dateTimeLabel: "기억할 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("yearLeft", "남은올해", 15, "down", {
    titleLabel: "올해의 이름",
    dateTimeLabel: "마지막 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("goal", "목표", 16, "down", {
    titleLabel: "어떤 목표인가요?",
    dateTimeLabel: "목표 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("hobby", "취미", 17, "up", {
    titleLabel: "어떤 취미인가요?",
    dateTimeLabel: "시작 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("diet", "다이어트", 18, "up", {
    titleLabel: "다이어트 이름",
    dateTimeLabel: "시작 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("payday", "월급", 19, "down", {
    titleLabel: "월급 문구",
    dateTimeLabel: "월급 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("cardPayment", "카드결제일", 20, "down", {
    titleLabel: "카드 문구",
    dateTimeLabel: "결제 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("graduation", "졸업", 21, "down", {
    titleLabel: "졸업 문구",
    dateTimeLabel: "졸업 시간",
    messageLabel: "한줄메모",
  }),
  createSimpleCategory("vacation", "휴가", 22, "down", {
    titleLabel: "휴가 문구",
    dateTimeLabel: "휴가 시간",
    messageLabel: "한줄메모",
  }),
];

const CATEGORY_PRIMARY_SLOT_COUNT = 9;
const CATEGORY_MORE_SLOT_COUNT = 15;

function createCategorySlot(index: number): CategorySlotDefinition {
  const category = EVENT_CATEGORIES.find((eventCategory) => eventCategory.slotIndex === index);

  if (category) {
    return {
      kind: "category",
      category,
    };
  }

  return {
    kind: "placeholder",
    id: `placeholder-${index + 1}`,
    label: `빈 카테고리 ${index + 1}`,
  };
}

export const CATEGORY_PRIMARY_SLOTS: CategorySlotDefinition[] = Array.from(
  { length: CATEGORY_PRIMARY_SLOT_COUNT },
  (_, index) => createCategorySlot(index),
);

export const CATEGORY_MORE_SLOTS: CategorySlotDefinition[] = Array.from({ length: CATEGORY_MORE_SLOT_COUNT }, (_, index) =>
  createCategorySlot(index + CATEGORY_PRIMARY_SLOT_COUNT),
);

export const CATEGORY_SLOTS: CategorySlotDefinition[] = [...CATEGORY_PRIMARY_SLOTS, ...CATEGORY_MORE_SLOTS];

export function getCategorySlotId(slot: CategorySlotDefinition): CategorySlotId {
  return slot.kind === "category" ? slot.category.id : slot.id;
}

export function getCategoryDefinition(categoryId: EventCategoryId): CategoryDefinition {
  const categoryDefinition = EVENT_CATEGORIES.find((category) => category.id === categoryId);

  if (!categoryDefinition) {
    throw new Error(`Unknown D-Second category: ${categoryId}`);
  }

  return categoryDefinition;
}
