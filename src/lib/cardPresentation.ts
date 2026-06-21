import {
  BACKGROUND_PHOTO_MAX_ZOOM,
  BACKGROUND_PHOTO_MIN_ZOOM,
  CARD_BACKGROUND_DIM_OPACITY_DEFAULT,
  CARD_BACKGROUND_DIM_OPACITY_MAX,
  CARD_BACKGROUND_DIM_OPACITY_MIN,
  CARD_TEXT_OFFSET_Y_DEFAULT,
  CARD_TEXT_OFFSET_Y_MAX,
  CARD_TEXT_OFFSET_Y_MIN,
} from "../constants";
import type { BackgroundPhotoCrop, CardBackgroundPhoto } from "../types";
import { clampNumber, isRecord } from "./common";

export function createDefaultBackgroundCrop(): BackgroundPhotoCrop {
  return {
    zoom: 1,
    x: 0,
    y: 0,
  };
}

export function normalizeBackgroundCrop(value: unknown): BackgroundPhotoCrop {
  if (!isRecord(value)) {
    return createDefaultBackgroundCrop();
  }

  return {
    zoom:
      typeof value.zoom === "number" && Number.isFinite(value.zoom)
        ? clampNumber(value.zoom, BACKGROUND_PHOTO_MIN_ZOOM, BACKGROUND_PHOTO_MAX_ZOOM)
        : 1,
    x: typeof value.x === "number" && Number.isFinite(value.x) ? clampNumber(value.x, -1, 1) : 0,
    y: typeof value.y === "number" && Number.isFinite(value.y) ? clampNumber(value.y, -1, 1) : 0,
  };
}

export function normalizeCardBackgroundPhoto(value: unknown): CardBackgroundPhoto | undefined {
  if (!isRecord(value) || value.sourceType !== "local-data-url" || typeof value.dataUrl !== "string") {
    return undefined;
  }

  if (!value.dataUrl.startsWith("data:image/")) {
    return undefined;
  }

  return {
    sourceType: "local-data-url",
    dataUrl: value.dataUrl,
    crop: normalizeBackgroundCrop(value.crop),
  };
}

export function normalizeCardTextOffsetY(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(clampNumber(value, CARD_TEXT_OFFSET_Y_MIN, CARD_TEXT_OFFSET_Y_MAX))
    : CARD_TEXT_OFFSET_Y_DEFAULT;
}

export function normalizeCardBackgroundDimOpacity(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? clampNumber(value, CARD_BACKGROUND_DIM_OPACITY_MIN, CARD_BACKGROUND_DIM_OPACITY_MAX)
    : CARD_BACKGROUND_DIM_OPACITY_DEFAULT;
}

export function invertCardBackgroundDimOpacity(value: number) {
  return normalizeCardBackgroundDimOpacity(
    CARD_BACKGROUND_DIM_OPACITY_MIN + CARD_BACKGROUND_DIM_OPACITY_MAX - value,
  );
}
