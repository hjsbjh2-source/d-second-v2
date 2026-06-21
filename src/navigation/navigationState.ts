import type { AppPage, DSecondHistoryState, DSecondNavigationState } from "../types";
import { isRecord } from "../lib/common";

const NAVIGATION_SESSION_STORAGE_KEY = "d-second:navigation-state";

export function isAppPage(value: unknown): value is AppPage {
  return value === "home" || value === "create" || value === "detail" || value === "edit" || value === "photoEdit";
}

export function shouldKeepSelectedEventId(page: AppPage) {
  return page === "detail" || page === "edit" || page === "photoEdit";
}

export function createNavigationState(
  page: AppPage,
  selectedEventId: string | null = null,
): DSecondNavigationState {
  return {
    page,
    selectedEventId: shouldKeepSelectedEventId(page) ? selectedEventId : null,
  };
}

export function getHistoryPage() {
  const historyState = window.history.state as DSecondHistoryState | null;

  return isAppPage(historyState?.dSecondPage) ? historyState.dSecondPage : null;
}

export function getHistorySelectedEventId() {
  const historyState = window.history.state as DSecondHistoryState | null;

  return typeof historyState?.selectedEventId === "string" ? historyState.selectedEventId : null;
}

export function getNavigationStateFromHistoryState(historyState: unknown): DSecondNavigationState {
  if (!isRecord(historyState) || !isAppPage(historyState.dSecondPage)) {
    return createNavigationState("home");
  }

  const selectedEventId = typeof historyState.selectedEventId === "string" ? historyState.selectedEventId : null;

  return createNavigationState(historyState.dSecondPage, selectedEventId);
}

function buildHistoryState(page: AppPage, selectedEventId: string | null = null): DSecondHistoryState {
  const historyState = window.history.state;
  const baseState = historyState && typeof historyState === "object" ? historyState : {};
  const nextState = {
    ...baseState,
    dSecondPage: page,
  };

  if (selectedEventId) {
    nextState.selectedEventId = selectedEventId;
  } else {
    delete nextState.selectedEventId;
  }

  return nextState;
}

export function replaceHistoryPage(page: AppPage, selectedEventId: string | null = null) {
  window.history.replaceState(buildHistoryState(page, selectedEventId), "", window.location.href);
}

export function pushHistoryPage(page: AppPage, selectedEventId: string | null = null) {
  window.history.pushState(buildHistoryState(page, selectedEventId), "", window.location.href);
}

function loadNavigationSessionState(): DSecondNavigationState | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const storedValue = window.sessionStorage.getItem(NAVIGATION_SESSION_STORAGE_KEY);

    if (!storedValue) {
      return null;
    }

    const parsedValue = JSON.parse(storedValue) as unknown;

    if (!isRecord(parsedValue) || !isAppPage(parsedValue.page)) {
      return null;
    }

    const selectedEventId = typeof parsedValue.selectedEventId === "string" ? parsedValue.selectedEventId : null;

    return createNavigationState(parsedValue.page, selectedEventId);
  } catch {
    return null;
  }
}

export function saveNavigationSessionState(page: AppPage, selectedEventId: string | null = null) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.setItem(
      NAVIGATION_SESSION_STORAGE_KEY,
      JSON.stringify(createNavigationState(page, selectedEventId)),
    );
  } catch {
    // Navigation restore is a convenience. The app can still fall back to home.
  }
}

export function getInitialNavigationState() {
  const historyPage = getHistoryPage();

  if (historyPage) {
    return createNavigationState(historyPage, getHistorySelectedEventId());
  }

  return loadNavigationSessionState() ?? createNavigationState("home");
}
