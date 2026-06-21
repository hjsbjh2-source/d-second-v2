import type { CardBackgroundPhoto, SavedEvent } from "../types";

const PHOTO_DATABASE_NAME = "d-second-photo-store";
const PHOTO_DATABASE_VERSION = 1;
const LOVE_EVENT_PHOTOS_STORE_NAME = "loveEventPhotos";

type StoredLoveEventPhoto = {
  eventId: string;
  photo: CardBackgroundPhoto;
};

function openPhotoDatabase() {
  return new Promise<IDBDatabase | null>((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      resolve(null);
      return;
    }

    const request = window.indexedDB.open(PHOTO_DATABASE_NAME, PHOTO_DATABASE_VERSION);

    request.addEventListener("upgradeneeded", () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(LOVE_EVENT_PHOTOS_STORE_NAME)) {
        database.createObjectStore(LOVE_EVENT_PHOTOS_STORE_NAME, { keyPath: "eventId" });
      }
    });

    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => resolve(null));
    request.addEventListener("blocked", () => resolve(null));
  });
}

export async function loadLoveEventBackgroundPhotos(eventIds: string[]) {
  const database = await openPhotoDatabase();
  const uniqueEventIds = Array.from(new Set(eventIds));

  if (!database || uniqueEventIds.length === 0) {
    database?.close();
    return new Map<string, CardBackgroundPhoto>();
  }

  return new Promise<Map<string, CardBackgroundPhoto>>((resolve) => {
    const photosByEventId = new Map<string, CardBackgroundPhoto>();
    const transaction = database.transaction(LOVE_EVENT_PHOTOS_STORE_NAME, "readonly");
    const store = transaction.objectStore(LOVE_EVENT_PHOTOS_STORE_NAME);

    uniqueEventIds.forEach((eventId) => {
      const request = store.get(eventId);

      request.addEventListener("success", () => {
        const storedPhoto = request.result as StoredLoveEventPhoto | undefined;

        if (storedPhoto?.photo) {
          photosByEventId.set(eventId, storedPhoto.photo);
        }
      });
    });

    transaction.addEventListener("complete", () => {
      database.close();
      resolve(photosByEventId);
    });
    transaction.addEventListener("error", () => {
      database.close();
      resolve(photosByEventId);
    });
    transaction.addEventListener("abort", () => {
      database.close();
      resolve(photosByEventId);
    });
  });
}

export async function saveLoveEventBackgroundPhotos(loveEvents: SavedEvent[]) {
  const database = await openPhotoDatabase();

  if (!database) {
    return;
  }

  return new Promise<void>((resolve) => {
    const transaction = database.transaction(LOVE_EVENT_PHOTOS_STORE_NAME, "readwrite");
    const store = transaction.objectStore(LOVE_EVENT_PHOTOS_STORE_NAME);

    loveEvents.forEach((event) => {
      if (event.backgroundPhoto) {
        const storedPhoto: StoredLoveEventPhoto = {
          eventId: event.id,
          photo: event.backgroundPhoto,
        };

        store.put(storedPhoto);
        return;
      }

      store.delete(event.id);
    });

    transaction.addEventListener("complete", () => {
      database.close();
      resolve();
    });
    transaction.addEventListener("error", () => {
      database.close();
      resolve();
    });
    transaction.addEventListener("abort", () => {
      database.close();
      resolve();
    });
  });
}
