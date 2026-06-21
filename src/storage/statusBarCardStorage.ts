const ACTIVE_STATUS_BAR_EVENT_ID_STORAGE_KEY = "d-second:active-status-bar-event-id";

export function loadActiveStatusBarEventId() {
  try {
    const eventId = window.localStorage.getItem(ACTIVE_STATUS_BAR_EVENT_ID_STORAGE_KEY);

    return eventId && eventId.trim() ? eventId : null;
  } catch {
    return null;
  }
}

export function saveActiveStatusBarEventId(eventId: string | null) {
  try {
    if (!eventId) {
      window.localStorage.removeItem(ACTIVE_STATUS_BAR_EVENT_ID_STORAGE_KEY);
      return;
    }

    window.localStorage.setItem(ACTIVE_STATUS_BAR_EVENT_ID_STORAGE_KEY, eventId);
  } catch {
    // Local storage is only a UI hint. Native notification state remains authoritative on Android.
  }
}
