import type { GalleryItem, MusicTrack } from '../types';

const DB_NAME = 'semesta_amalia_media_v1';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_TRACKS = 'tracks';
const FALLBACK_KEY = 'semesta_amalia_media_fallback_v1';

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_TRACKS)) {
          db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallback(): { photos: GalleryItem[]; tracks: MusicTrack[] } {
  try {
    const raw = JSON.parse(localStorage.getItem(FALLBACK_KEY) || '{}');
    return {
      photos: Array.isArray(raw?.photos) ? raw.photos : [],
      tracks: Array.isArray(raw?.tracks) ? raw.tracks : [],
    };
  } catch {
    return { photos: [], tracks: [] };
  }
}

function writeFallback(data: { photos: GalleryItem[]; tracks: MusicTrack[] }): void {
  localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
    req.onerror = () => reject(req.error || new Error('Gagal membaca penyimpanan perangkat.'));
  });
}

function putInStore<T>(db: IDBDatabase, storeName: string, item: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Gagal menyimpan ke perangkat.'));
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Gagal menghapus dari perangkat.'));
  });
}

export async function loadLocalMedia(): Promise<{ photos: GalleryItem[]; tracks: MusicTrack[] }> {
  const db = await openMediaDb();
  if (!db) return readFallback();
  try {
    const [photos, tracks] = await Promise.all([
      getAllFromStore<GalleryItem>(db, STORE_PHOTOS),
      getAllFromStore<MusicTrack>(db, STORE_TRACKS),
    ]);
    return { photos, tracks };
  } catch {
    return readFallback();
  } finally {
    db.close();
  }
}

export async function saveLocalPhoto(photo: GalleryItem): Promise<void> {
  const db = await openMediaDb();
  if (!db) {
    const cur = readFallback();
    cur.photos.push(photo);
    writeFallback(cur);
    return;
  }
  try {
    await putInStore(db, STORE_PHOTOS, photo);
  } finally {
    db.close();
  }
}

export async function deleteLocalPhoto(id: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) {
    const cur = readFallback();
    cur.photos = cur.photos.filter((p) => p.id !== id);
    writeFallback(cur);
    return;
  }
  try {
    await deleteFromStore(db, STORE_PHOTOS, id);
  } finally {
    db.close();
  }
}

export async function saveLocalTrack(track: MusicTrack): Promise<void> {
  const db = await openMediaDb();
  if (!db) {
    const cur = readFallback();
    cur.tracks.push(track);
    writeFallback(cur);
    return;
  }
  try {
    await putInStore(db, STORE_TRACKS, track);
  } finally {
    db.close();
  }
}

export async function deleteLocalTrack(id: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) {
    const cur = readFallback();
    cur.tracks = cur.tracks.filter((t) => t.id !== id);
    writeFallback(cur);
    return;
  }
  try {
    await deleteFromStore(db, STORE_TRACKS, id);
  } finally {
    db.close();
  }
}
