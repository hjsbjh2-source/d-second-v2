import { SECOND_CARD_TEXT_MAX_LINES } from "../constants";

export function limitCardText(value: string, maxLength: number) {
  return Array.from(value.replace(/\r\n?/g, "\n").split("\n").slice(0, SECOND_CARD_TEXT_MAX_LINES).join("\n"))
    .slice(0, maxLength)
    .join("");
}

export function normalizeStoredText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalizedText = limitCardText(value, maxLength).trim();

  return normalizedText || fallback;
}

export function normalizeCardText(value: string, fallback: string, maxLength: number) {
  const normalizedText = limitCardText(value, maxLength).trim();

  return normalizedText || fallback;
}
