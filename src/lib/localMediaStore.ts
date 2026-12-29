import type { GalleryItem, MusicTrack, PlaylistState } from '../types';

const DB_NAME = 'semesta_amalia_media_v1';
const DB_VERSION = 2;
const STORE_PHOTOS = 'photos';
const STORE_TRACKS = 'tracks';
const STORE_META = 'meta';
const PLAYLIST_META_KEY = 'playlist_state_v1';
const FALLBACK_KEY = 'semesta_amalia_media_fallback_v1';
const PLAYLIST_FALLBACK_KEY = 'semesta_amalia_playlist_state_v1';

export const DEFAULT_PLAYLIST_STATE: PlaylistState = {
  order: [],
  deletedIds: [],
  overrides: {},
  defaultTrackId: null,
  remotePlaylistUrl: '',
  updatedAt: 0,
};

function sanitizePlaylistState(raw: unknown): PlaylistState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PLAYLIST_STATE };
  const obj = raw as Partial<PlaylistState>;
  const order = Array.isArray(obj.order)
    ? obj.order.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  const deletedIds = Array.isArray(obj.deletedIds)
    ? obj.deletedIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  const overrides: PlaylistState['overrides'] = {};
  if (obj.overrides && typeof obj.overrides === 'object') {
    for (const [k, v] of Object.entries(obj.overrides)) {
      if (!v || typeof v !== 'object') continue;
      overrides[k] = {
        ...(typeof v.judul === 'string' ? { judul: v.judul } : {}),
        ...(typeof v.artis === 'string' ? { artis: v.artis } : {}),
        ...(typeof v.enabled === 'boolean' ? { enabled: v.enabled } : {}),
      };
    }
  }
  return {
    order,
    deletedIds,
    overrides,
    defaultTrackId: typeof obj.defaultTrackId === 'string' && obj.defaultTrackId ? obj.defaultTrackId : null,
    remotePlaylistUrl: typeof obj.remotePlaylistUrl === 'string' ? obj.remotePlaylistUrl.trim() : '',
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
  };
}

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
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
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
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // Abaikan jika kuota localStorage penuh (IndexedDB tetap menyimpan data utama)
  }
}

function readPlaylistFallback(): PlaylistState {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYLIST_FALLBACK_KEY) || 'null');
    return sanitizePlaylistState(raw);
  } catch {
    return { ...DEFAULT_PLAYLIST_STATE };
  }
}

function writePlaylistFallback(state: PlaylistState): void {
  try {
    localStorage.setItem(PLAYLIST_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Abaikan error storage
  }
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

function getFromStore<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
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

export async function loadPlaylistState(): Promise<PlaylistState> {
  const fallback = readPlaylistFallback();
  const db = await openMediaDb();
  if (!db) return fallback;
  try {
    if (!db.objectStoreNames.contains(STORE_META)) return fallback;
    const row = await getFromStore<{ key: string; value: PlaylistState }>(
      db,
      STORE_META,
      PLAYLIST_META_KEY
    );
    if (!row?.value) return fallback;
    const clean = sanitizePlaylistState(row.value);
    writePlaylistFallback(clean);
    return clean;
  } catch {
    return fallback;
  } finally {
    db.close();
  }
}

export async function savePlaylistState(state: PlaylistState): Promise<PlaylistState> {
  const clean = sanitizePlaylistState({ ...state, updatedAt: Date.now() });
  writePlaylistFallback(clean);
  const db = await openMediaDb();
  if (!db) return clean;
  try {
    if (db.objectStoreNames.contains(STORE_META)) {
      await putInStore(db, STORE_META, { key: PLAYLIST_META_KEY, value: clean });
    }
    return clean;
  } finally {
    db.close();
  }
}

export async function loadLocalMedia(): Promise<{
  photos: GalleryItem[];
  tracks: MusicTrack[];
  playlistState: PlaylistState;
}> {
  const db = await openMediaDb();
  if (!db) {
    const fb = readFallback();
    return { ...fb, playlistState: readPlaylistFallback() };
  }
  try {
    const [photos, tracks, metaRow] = await Promise.all([
      getAllFromStore<GalleryItem>(db, STORE_PHOTOS),
      getAllFromStore<MusicTrack>(db, STORE_TRACKS),
      db.objectStoreNames.contains(STORE_META)
        ? getFromStore<{ key: string; value: PlaylistState }>(db, STORE_META, PLAYLIST_META_KEY)
        : Promise.resolve(null),
    ]);
    const playlistState = metaRow?.value
      ? sanitizePlaylistState(metaRow.value)
      : readPlaylistFallback();
    return { photos, tracks, playlistState };
  } catch {
    const fb = readFallback();
    return { ...fb, playlistState: readPlaylistFallback() };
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
    const idx = cur.tracks.findIndex((t) => t.id === track.id);
    if (idx >= 0) cur.tracks[idx] = track;
    else cur.tracks.push(track);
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

interface CapHttpResponse {
  status: number;
  data: unknown;
}

interface CapGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    CapacitorHttp?: {
      request: (opts: {
        url: string;
        method?: string;
        headers?: Record<string, string>;
        responseType?: 'json' | 'text';
        connectTimeout?: number;
        readTimeout?: number;
      }) => Promise<CapHttpResponse>;
    };
  };
}

/**
 * Mengambil playlist JSON online (format `{ tracks: [{ id, judul, artis, file }] }` atau array langsung)
 * lewat CapacitorHttp di Android APK atau fetch di browser, lalu menyimpannya permanen di perangkat.
 */
export async function syncRemotePlaylistTracks(remoteUrl: string): Promise<MusicTrack[]> {
  const cleanUrl = remoteUrl.trim();
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(cleanUrl);
  } catch {
    throw new Error('URL playlist JSON tidak valid.');
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('URL playlist harus memakai http:// atau https://.');
  }

  let payload: unknown;
  const cap = (window as unknown as { Capacitor?: CapGlobal }).Capacitor;
  const nativeHttp = cap?.isNativePlatform?.() ? cap.Plugins?.CapacitorHttp : undefined;

  if (nativeHttp?.request) {
    const res = await nativeHttp.request({
      url: cleanUrl,
      method: 'GET',
      headers: { Accept: 'application/json' },
      responseType: 'json',
      connectTimeout: 12000,
      readTimeout: 15000,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Gagal mengambil playlist online (HTTP ${res.status}).`);
    }
    payload = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  } else {
    const res = await fetch(cleanUrl, { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      throw new Error(`Gagal mengambil playlist online (HTTP ${res.status}).`);
    }
    payload = await res.json();
  }

  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { tracks?: unknown }).tracks)
    ? (payload as { tracks: unknown[] }).tracks
    : null;

  if (!rawList) {
    throw new Error('Format JSON tidak dikenali. Gunakan array lagu atau { "tracks": [...] }.');
  }

  const synced: MusicTrack[] = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const rawFile = typeof obj.file === 'string' ? obj.file.trim() : typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!rawFile || !/^https?:\/\//i.test(rawFile)) return;
    const judul =
      typeof obj.judul === 'string' && obj.judul.trim()
        ? obj.judul.trim().slice(0, 80)
        : typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim().slice(0, 80)
        : `Lagu Online ${idx + 1}`;
    const artis =
      typeof obj.artis === 'string' && obj.artis.trim()
        ? obj.artis.trim().slice(0, 60)
        : 'Playlist Online';
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `sync-${idx + 1}-${rawFile.slice(-16)}`;
    synced.push({
      id: rawId,
      judul,
      artis,
      file: rawFile,
      sourceType: 'online-sync',
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
    });
  });

  const existing = await loadLocalMedia();
  const keptNonSync = existing.tracks.filter((t) => t.sourceType !== 'online-sync');
  const nextTracks = [...keptNonSync, ...synced];

  // Sinkronkan ke store tracks IndexedDB
  const db = await openMediaDb();
  if (!db) {
    writeFallback({ photos: existing.photos, tracks: nextTracks });
    return synced;
  }
  try {
    for (const old of existing.tracks) {
      if (old.sourceType === 'online-sync') {
        await deleteFromStore(db, STORE_TRACKS, old.id);
      }
    }
    for (const item of synced) {
      await putInStore(db, STORE_TRACKS, item);
    }
  } finally {
    db.close();
  }
  return synced;
}
