export type FeatureScope = "detailAction" | "detailBlock" | "editCommon" | "editCategory";

export type FeatureId =
  | "editEvent"
  | "statusBarCard"
  | "shareCapture"
  | "shareCode"
  | "deleteEvent"
  | "cardText"
  | "dateTime"
  | "backgroundPhoto"
  | "textPosition"
  | "backgroundDim"
  | "loveMilestoneBlock"
  | "examFocusBlock"
  | "abstinenceRecordBlock"
  | "resetStartTimeBlock"
  | "promiseDetailsBlock";

export type FeatureDefinition = {
  id: FeatureId;
  label: string;
  scope: FeatureScope;
  description: string;
};

export const FEATURE_DEFINITIONS: Record<FeatureId, FeatureDefinition> = {
  editEvent: {
    id: "editEvent",
    label: "수정하기",
    scope: "detailAction",
    description: "카드의 공통 수정 화면으로 이동합니다.",
  },
  statusBarCard: {
    id: "statusBarCard",
    label: "상단바생성",
    scope: "detailAction",
    description: "선택한 카드를 Android 상단바 알림으로 고정합니다.",
  },
  shareCapture: {
    id: "shareCapture",
    label: "캡쳐하기",
    scope: "detailAction",
    description: "사진 또는 영상으로 카드를 저장합니다.",
  },
  shareCode: {
    id: "shareCode",
    label: "공유코드",
    scope: "detailAction",
    description: "사진을 제외한 카드 설정을 코드로 공유합니다.",
  },
  deleteEvent: {
    id: "deleteEvent",
    label: "삭제하기",
    scope: "detailAction",
    description: "저장된 카드를 삭제합니다.",
  },
  cardText: {
    id: "cardText",
    label: "문장",
    scope: "editCommon",
    description: "카드의 첫 문장과 마지막 문장을 수정합니다.",
  },
  dateTime: {
    id: "dateTime",
    label: "날짜와 시간",
    scope: "editCommon",
    description: "카운터 계산 기준이 되는 날짜와 시간을 수정합니다.",
  },
  backgroundPhoto: {
    id: "backgroundPhoto",
    label: "사진",
    scope: "editCommon",
    description: "카드 배경 사진을 변경합니다.",
  },
  textPosition: {
    id: "textPosition",
    label: "글자 위치",
    scope: "editCommon",
    description: "카드 위 글자의 세로 위치를 조정합니다.",
  },
  backgroundDim: {
    id: "backgroundDim",
    label: "배경 밝기",
    scope: "editCommon",
    description: "사진 위 글자가 잘 보이도록 배경 밝기를 조정합니다.",
  },
  loveMilestoneBlock: {
    id: "loveMilestoneBlock",
    label: "기념일",
    scope: "detailBlock",
    description: "사랑 카드의 다가오는 일째, 주년, 기념초를 보여줍니다.",
  },
  examFocusBlock: {
    id: "examFocusBlock",
    label: "집중",
    scope: "detailBlock",
    description: "시험 카드에서 뽀모도로와 집중타이머로 누적 집중시간을 기록합니다.",
  },
  abstinenceRecordBlock: {
    id: "abstinenceRecordBlock",
    label: "기록",
    scope: "detailBlock",
    description: "금주/금연 카드의 최고기록과 리셋 횟수를 보여줍니다.",
  },
  resetStartTimeBlock: {
    id: "resetStartTimeBlock",
    label: "리셋",
    scope: "detailBlock",
    description: "카운터의 시작 시간을 현재 시간으로 다시 맞춥니다.",
  },
  promiseDetailsBlock: {
    id: "promiseDetailsBlock",
    label: "약속 상세보기",
    scope: "detailBlock",
    description: "약속의 언제, 어디서, 누구와, 기타 메모를 접었다 펼쳐 저장합니다.",
  },
};

export function getFeatureDefinition(featureId: FeatureId): FeatureDefinition {
  return FEATURE_DEFINITIONS[featureId];
}

export function getFeatureDefinitions(featureIds: FeatureId[]): FeatureDefinition[] {
  return featureIds.map((featureId) => getFeatureDefinition(featureId));
}
