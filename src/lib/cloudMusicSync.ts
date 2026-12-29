import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type { MusicTrack, PlaylistState } from '../types';
import {
  DEFAULT_PLAYLIST_STATE,
  deleteLocalTrack,
  loadLocalMedia,
  saveLocalTrack,
  savePlaylistState,
} from './localMediaStore';

export const ADMIN_CLOUD_EMAIL = 'kalzyxhound@gmail.com';
export const MAX_CLOUD_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB (<= 23 chunk Firestore)
const CHUNK_CHAR_SIZE = 500_000;
const TRACKS_COLLECTION = 'cloud_music_tracks';
const CONFIG_COLLECTION = 'cloud_playlist_config';
const CONFIG_DOC_ID = 'main';

interface CloudTrackDoc {
  schemaVersion: number;
  id: string;
  judul: string;
  artis: string;
  sourceType: MusicTrack['sourceType'];
  file: string;
  chunkCount: number;
  mimeType: string;
  originalFileName: string;
  sizeBytes: number;
  enabled: boolean;
  deleted: boolean;
  ownerUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

interface CloudPlaylistConfigDoc {
  schemaVersion: number;
  order: string[];
  deletedIds: string[];
  defaultTrackId: string;
  remotePlaylistUrl: string;
  ownerUid: string;
  updatedAt?: Timestamp;
}

export function sanitizeCloudId(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 128);
  return cleaned || `track_${Date.now()}`;
}

export function isAuthorizedCloudAdmin(user: User | null): boolean {
  if (!user) return false;
  return (
    user.emailVerified === true &&
    typeof user.email === 'string' &&
    user.email.toLowerCase() === ADMIN_CLOUD_EMAIL
  );
}

export async function consumeCloudRedirectResult(): Promise<User | null> {
  try {
    const res = await getRedirectResult(auth);
    if (!res?.user) return null;
    if (!isAuthorizedCloudAdmin(res.user)) {
      await signOut(auth);
      throw new Error(
        `Akun Google harus menggunakan email admin terverifikasi (${ADMIN_CLOUD_EMAIL}).`
      );
    }
    return res.user;
  } catch (err) {
    if (err instanceof Error && err.message.includes(ADMIN_CLOUD_EMAIL)) throw err;
    return null;
  }
}

export async function signInCloudAdmin(): Promise<User> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    if (!isAuthorizedCloudAdmin(cred.user)) {
      await signOut(auth);
      throw new Error(
        `Akun Google harus menggunakan email admin terverifikasi (${ADMIN_CLOUD_EMAIL}).`
      );
    }
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string } | undefined)?.code || '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, googleProvider);
      throw new Error('Mengalihkan ke halaman login Google...');
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      throw new Error(
        `Domain (${host}) belum diizinkan di Firebase Auth. Buka lewat tab browser penuh atau tambahkan domain ke Authorized Domains Firebase.`
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Login Google dibatalkan sebelum selesai.');
    }
    throw err;
  }
}

export async function signOutCloudAdmin(): Promise<void> {
  await signOut(auth);
}

function isNetworkOfflineError(error: unknown): boolean {
  const code = (error as { code?: string } | undefined)?.code || '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    /offline|network|unavailable/i.test(msg)
  );
}

function isPermissionError(error: unknown): boolean {
  const code = (error as { code?: string } | undefined)?.code || '';
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'permission-denied' || /insufficient permissions|permission-denied/i.test(msg);
}

function timestampToMs(ts?: Timestamp): number {
  if (!ts || typeof ts.toMillis !== 'function') return 0;
  return ts.toMillis();
}

export async function pushTrackToCloud(track: MusicTrack): Promise<string> {
  const user = auth.currentUser;
  if (!isAuthorizedCloudAdmin(user) || !user) {
    throw new Error('Masuk dengan akun Google Admin terlebih dahulu untuk sinkronisasi Cloud.');
  }

  const cloudId = sanitizeCloudId(track.id);
  const trackPath = `${TRACKS_COLLECTION}/${cloudId}`;
  const isData = track.file.startsWith('data:');

  let chunks: string[] = [];
  let mimeType = 'audio/mpeg';
  let sizeBytes = Math.max(0, Math.min(MAX_CLOUD_AUDIO_BYTES, Math.round(track.sizeBytes || 0)));

  if (isData) {
    const mimeMatch = track.file.match(/^data:([^;]+);/i);
    if (mimeMatch?.[1]) mimeType = mimeMatch[1].slice(0, 64);
    const estimatedBytes = Math.floor((track.file.length * 3) / 4);
    if (sizeBytes === 0) sizeBytes = estimatedBytes;
    if (sizeBytes > MAX_CLOUD_AUDIO_BYTES || track.file.length > 24 * CHUNK_CHAR_SIZE) {
      throw new Error(
        `Lagu "${track.judul}" melebihi batas upload Cloud (maksimal 8 MB). Gunakan URL Online untuk file besar.`
      );
    }
    for (let i = 0; i < track.file.length; i += CHUNK_CHAR_SIZE) {
      chunks.push(track.file.slice(i, i + CHUNK_CHAR_SIZE));
    }
  }

  const trackRef = doc(db, TRACKS_COLLECTION, cloudId);
  let existsOnCloud = false;
  let oldChunkCount = 0;

  try {
    const snap = await getDoc(trackRef);
    existsOnCloud = snap.exists();
    if (existsOnCloud) {
      oldChunkCount = Number((snap.data() as Partial<CloudTrackDoc>)?.chunkCount || 0);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, trackPath);
  }

  const safeTitle = track.judul.trim().slice(0, 80) || 'Lagu Tanpa Judul';
  const safeArtist = (track.artis || 'Musik Semesta Amalia').trim().slice(0, 60);
  const safeFile = isData
    ? `chunked://${TRACKS_COLLECTION}/${cloudId}`
    : track.file.trim().slice(0, 2048);
  const safeSource = track.sourceType || (isData ? 'device-upload' : 'online-url');
  const safeOrigName = (track.originalFileName || '').slice(0, 160);

  if (!existsOnCloud) {
    try {
      await setDoc(trackRef, {
        schemaVersion: 1,
        id: cloudId,
        judul: safeTitle,
        artis: safeArtist,
        sourceType: safeSource,
        file: safeFile,
        chunkCount: chunks.length,
        mimeType,
        originalFileName: safeOrigName,
        sizeBytes,
        enabled: track.enabled !== false,
        deleted: false,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, trackPath);
    }
  } else {
    try {
      await updateDoc(trackRef, {
        judul: safeTitle,
        artis: safeArtist,
        sourceType: safeSource,
        file: safeFile,
        chunkCount: chunks.length,
        mimeType,
        originalFileName: safeOrigName,
        sizeBytes,
        enabled: track.enabled !== false,
        deleted: false,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, trackPath);
    }
  }

  // Check existing chunks so updates use updateDoc (preserving immutable createdAt) and unchanged chunks are skipped
  const existingChunks = new Map<string, string>();
  if (existsOnCloud || oldChunkCount > 0) {
    const chunksListPath = `${TRACKS_COLLECTION}/${cloudId}/chunks`;
    try {
      const existingSnap = await getDocs(
        query(collection(db, TRACKS_COLLECTION, cloudId, 'chunks'), where('schemaVersion', '==', 1), limit(30))
      );
      for (const d of existingSnap.docs) {
        const cData = d.data() as { data?: string };
        if (typeof cData?.data === 'string') {
          existingChunks.set(d.id, cData.data);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, chunksListPath);
    }
  }

  // Write chunks only after parent exists (Master Gate in firestore.rules)
  for (let i = 0; i < chunks.length; i++) {
    const chunkId = String(i);
    const chunkPath = `${TRACKS_COLLECTION}/${cloudId}/chunks/${chunkId}`;
    const chunkRef = doc(db, TRACKS_COLLECTION, cloudId, 'chunks', chunkId);
    const prevData = existingChunks.get(chunkId);

    if (prevData !== undefined) {
      if (prevData === chunks[i]) continue;
      try {
        await updateDoc(chunkRef, {
          chunkIndex: i,
          data: chunks[i],
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, chunkPath);
      }
    } else {
      try {
        await setDoc(chunkRef, {
          schemaVersion: 1,
          trackId: cloudId,
          chunkIndex: i,
          data: chunks[i],
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, chunkPath);
      }
    }
  }

  // Clean up any leftover chunks if a longer file was replaced with a shorter one
  for (const staleId of existingChunks.keys()) {
    const idx = Number(staleId);
    if (Number.isFinite(idx) && idx >= chunks.length) {
      const chunkPath = `${TRACKS_COLLECTION}/${cloudId}/chunks/${staleId}`;
      try {
        await deleteDoc(doc(db, TRACKS_COLLECTION, cloudId, 'chunks', staleId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, chunkPath);
      }
    }
  }

  // Stamp cloudUpdatedAt locally so Admin immediately shows "Tersinkron Cloud"
  if (track.sourceType !== 'apk-local') {
    if (cloudId !== track.id) {
      await deleteLocalTrack(track.id);
    }
    await saveLocalTrack({
      ...track,
      id: cloudId,
      cloudUpdatedAt: Date.now(),
    });
  }

  return cloudId;
}

export async function pushTrackMetadataUpdateToCloud(track: MusicTrack): Promise<void> {
  const user = auth.currentUser;
  if (!isAuthorizedCloudAdmin(user) || !user) return;
  const cloudId = sanitizeCloudId(track.id);
  const trackPath = `${TRACKS_COLLECTION}/${cloudId}`;
  const trackRef = doc(db, TRACKS_COLLECTION, cloudId);

  try {
    const snap = await getDoc(trackRef);
    if (!snap.exists()) {
      await pushTrackToCloud(track);
      return;
    }
    await updateDoc(trackRef, {
      judul: track.judul.trim().slice(0, 80) || 'Lagu Tanpa Judul',
      artis: (track.artis || 'Musik Semesta Amalia').trim().slice(0, 60),
      enabled: track.enabled !== false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, trackPath);
  }
}

export async function deleteTrackInCloud(rawTrackId: string): Promise<void> {
  const user = auth.currentUser;
  if (!isAuthorizedCloudAdmin(user) || !user) return;

  const cloudId = sanitizeCloudId(rawTrackId);
  const trackPath = `${TRACKS_COLLECTION}/${cloudId}`;
  const trackRef = doc(db, TRACKS_COLLECTION, cloudId);

  try {
    const snap = await getDoc(trackRef);
    if (!snap.exists()) return;

    const data = snap.data() as Partial<CloudTrackDoc>;
    const chunkCount = Number(data?.chunkCount || 0);

    for (let i = 0; i < chunkCount; i++) {
      const chunkPath = `${TRACKS_COLLECTION}/${cloudId}/chunks/${i}`;
      try {
        await deleteDoc(doc(db, TRACKS_COLLECTION, cloudId, 'chunks', String(i)));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, chunkPath);
      }
    }

    await updateDoc(trackRef, {
      deleted: true,
      enabled: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, trackPath);
  }
}

export async function pushPlaylistConfigToCloud(state: PlaylistState): Promise<void> {
  const user = auth.currentUser;
  if (!isAuthorizedCloudAdmin(user) || !user) return;

  const configPath = `${CONFIG_COLLECTION}/${CONFIG_DOC_ID}`;
  const configRef = doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID);
  const cleanOrder = state.order.slice(0, 100).map((id) => sanitizeCloudId(id));
  const cleanDeleted = state.deletedIds.slice(0, 100).map((id) => sanitizeCloudId(id));
  const cleanDefault = state.defaultTrackId ? sanitizeCloudId(state.defaultTrackId) : '';
  const cleanRemoteUrl = (state.remotePlaylistUrl || '').trim().slice(0, 1024);

  let existsOnCloud = false;
  try {
    const snap = await getDoc(configRef);
    existsOnCloud = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, configPath);
  }

  if (!existsOnCloud) {
    try {
      await setDoc(configRef, {
        schemaVersion: 1,
        order: cleanOrder,
        deletedIds: cleanDeleted,
        defaultTrackId: cleanDefault,
        remotePlaylistUrl: cleanRemoteUrl,
        ownerUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, configPath);
    }
  } else {
    try {
      await updateDoc(configRef, {
        order: cleanOrder,
        deletedIds: cleanDeleted,
        defaultTrackId: cleanDefault,
        remotePlaylistUrl: cleanRemoteUrl,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, configPath);
    }
  }
}

export interface CloudSyncSummary {
  changed: boolean;
  syncedTracks: number;
  removedTracks: number;
}

/**
 * Mengambil pembaruan musik dan konfigurasi playlist dari Firestore saat online,
 * lalu menyimpannya ke IndexedDB lokal agar tetap dapat diputar saat offline di Android APK.
 */
export async function pullCloudMusicToLocal(): Promise<CloudSyncSummary> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { changed: false, syncedTracks: 0, removedTracks: 0 };
  }

  const localBefore = await loadLocalMedia();
  const localById = new Map<string, MusicTrack>();
  for (const t of localBefore.tracks) {
    localById.set(t.id, t);
    localById.set(sanitizeCloudId(t.id), t);
  }

  let cloudConfig: Partial<CloudPlaylistConfigDoc> | null = null;
  try {
    const cfgSnap = await getDoc(doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID));
    if (cfgSnap.exists()) {
      cloudConfig = cfgSnap.data() as CloudPlaylistConfigDoc;
    }
  } catch (error) {
    if (isPermissionError(error)) {
      handleFirestoreError(error, OperationType.GET, `${CONFIG_COLLECTION}/${CONFIG_DOC_ID}`);
    }
    if (isNetworkOfflineError(error)) {
      return { changed: false, syncedTracks: 0, removedTracks: 0 };
    }
    return { changed: false, syncedTracks: 0, removedTracks: 0 };
  }

  let trackDocs: CloudTrackDoc[] = [];
  try {
    const q = query(
      collection(db, TRACKS_COLLECTION),
      where('schemaVersion', '==', 1),
      limit(50)
    );
    const snap = await getDocs(q);
    trackDocs = snap.docs.map((d) => d.data() as CloudTrackDoc);
  } catch (error) {
    if (isPermissionError(error)) {
      handleFirestoreError(error, OperationType.LIST, TRACKS_COLLECTION);
    }
    return { changed: false, syncedTracks: 0, removedTracks: 0 };
  }

  const cloudDeletedSet = new Set<string>(cloudConfig?.deletedIds || []);
  let changed = false;
  let syncedTracks = 0;
  let removedTracks = 0;

  // Map track ID updates (when local track id differed before sanitization)
  const localOverrides = { ...localBefore.playlistState.overrides };

  for (const remote of trackDocs) {
    if (!remote?.id) continue;
    const remoteUpdatedMs = timestampToMs(remote.updatedAt) || 1;
    const isDeleted = remote.deleted === true || cloudDeletedSet.has(remote.id);

    if (isDeleted) {
      cloudDeletedSet.add(remote.id);
      const localMatch = localById.get(remote.id);
      if (localMatch) {
        await deleteLocalTrack(localMatch.id);
        removedTracks++;
        changed = true;
      }
      continue;
    }

    if (remote.sourceType === 'apk-local') {
      const ovPayload = {
        judul: remote.judul,
        artis: remote.artis,
        enabled: remote.enabled,
      };
      const candidateIds = [
        remote.id,
        ...(remote.originalFileName
          ? [`music-${remote.originalFileName}`, `bundled-${remote.originalFileName}`]
          : []),
      ];
      for (const cid of candidateIds) {
        const prevOv = localOverrides[cid];
        if (
          !prevOv ||
          prevOv.judul !== ovPayload.judul ||
          prevOv.artis !== ovPayload.artis ||
          prevOv.enabled !== ovPayload.enabled
        ) {
          localOverrides[cid] = ovPayload;
          changed = true;
        }
      }
      continue;
    }

    const existing = localById.get(remote.id);
    const needsAudioDownload =
      remote.chunkCount > 0 &&
      (!existing ||
        !existing.file.startsWith('data:') ||
        (existing.sizeBytes || 0) !== (remote.sizeBytes || 0));

    let resolvedFile = remote.file;
    if (remote.chunkCount > 0) {
      if (!needsAudioDownload && existing) {
        resolvedFile = existing.file;
      } else {
        const chunksPath = `${TRACKS_COLLECTION}/${remote.id}/chunks`;
        try {
          const chunksQuery = query(
            collection(db, TRACKS_COLLECTION, remote.id, 'chunks'),
            where('schemaVersion', '==', 1),
            limit(30)
          );
          const chunksSnap = await getDocs(chunksQuery);
          const sorted = chunksSnap.docs
            .map((d) => d.data() as { chunkIndex: number; data: string })
            .sort((a, b) => a.chunkIndex - b.chunkIndex);
          if (sorted.length < remote.chunkCount) {
            continue; // Chunk belum lengkap, tunda agar tidak memutar file korup
          }
          resolvedFile = sorted.map((c) => c.data).join('');
        } catch (error) {
          if (isPermissionError(error)) {
            handleFirestoreError(error, OperationType.LIST, chunksPath);
          }
          continue;
        }
      }
    }

    const isSameMetadata =
      existing &&
      existing.id === remote.id &&
      existing.judul === remote.judul &&
      existing.artis === remote.artis &&
      existing.enabled === remote.enabled &&
      existing.file === resolvedFile &&
      (existing.cloudUpdatedAt || 0) >= remoteUpdatedMs;

    if (!isSameMetadata) {
      if (existing && existing.id !== remote.id) {
        await deleteLocalTrack(existing.id);
      }
      await saveLocalTrack({
        id: remote.id,
        judul: remote.judul,
        artis: remote.artis,
        file: resolvedFile,
        sourceType: remote.sourceType === 'online-sync' ? 'online-sync' : remote.chunkCount > 0 ? 'device-upload' : 'online-url',
        enabled: remote.enabled,
        originalFileName: remote.originalFileName || undefined,
        sizeBytes: remote.sizeBytes || undefined,
        cloudUpdatedAt: remoteUpdatedMs,
      });
      localOverrides[remote.id] = {
        judul: remote.judul,
        artis: remote.artis,
        enabled: remote.enabled,
      };
      syncedTracks++;
      changed = true;
    }
  }

  // Delete any local tracks marked in cloudConfig.deletedIds
  for (const id of cloudDeletedSet) {
    const localMatch = localById.get(id);
    if (localMatch) {
      await deleteLocalTrack(localMatch.id);
      removedTracks++;
      changed = true;
    }
  }

  if (cloudConfig || changed) {
    const prevState = localBefore.playlistState || DEFAULT_PLAYLIST_STATE;
    const mergedDeleted = Array.from(new Set([...prevState.deletedIds, ...cloudDeletedSet]));
    const nextOrder =
      cloudConfig && Array.isArray(cloudConfig.order) && cloudConfig.order.length > 0
        ? cloudConfig.order.filter((id) => !cloudDeletedSet.has(id))
        : prevState.order;
    const nextDefault =
      cloudConfig && typeof cloudConfig.defaultTrackId === 'string'
        ? cloudConfig.defaultTrackId || null
        : prevState.defaultTrackId;
    const nextRemoteUrl =
      cloudConfig && typeof cloudConfig.remotePlaylistUrl === 'string'
        ? cloudConfig.remotePlaylistUrl
        : prevState.remotePlaylistUrl;

    const stateChanged =
      changed ||
      JSON.stringify(prevState.order) !== JSON.stringify(nextOrder) ||
      JSON.stringify(prevState.deletedIds) !== JSON.stringify(mergedDeleted) ||
      prevState.defaultTrackId !== nextDefault ||
      prevState.remotePlaylistUrl !== nextRemoteUrl;

    if (stateChanged) {
      await savePlaylistState({
        ...prevState,
        order: nextOrder,
        deletedIds: mergedDeleted,
        overrides: localOverrides,
        defaultTrackId: nextDefault,
        remotePlaylistUrl: nextRemoteUrl,
      });
      changed = true;
    }
  }

  return { changed, syncedTracks, removedTracks };
}

/**
 * Mendorong semua lagu yang saat ini masih berada di IndexedDB browser ke Cloud Firestore
 * agar langsung tersedia saat APK Android online.
 */
export async function pushAllLocalTracksToCloud(
  tracks: MusicTrack[],
  playlistState: PlaylistState
): Promise<number> {
  const user = auth.currentUser;
  if (!isAuthorizedCloudAdmin(user) || !user) {
    throw new Error('Hubungkan akun Google Admin terlebih dahulu sebelum mengirim lagu ke Cloud.');
  }

  const normalizedOrder: string[] = [];
  const idMap = new Map<string, string>();
  let pushedCount = 0;

  for (const track of tracks) {
    if (playlistState.deletedIds.includes(track.id)) continue;
    const cloudId = await pushTrackToCloud(track);
    idMap.set(track.id, cloudId);
    pushedCount++;
  }

  const sourceOrder = playlistState.order.length > 0 ? playlistState.order : tracks.map((t) => t.id);
  for (const rawId of sourceOrder) {
    const mapped = idMap.get(rawId) || sanitizeCloudId(rawId);
    if (!normalizedOrder.includes(mapped)) normalizedOrder.push(mapped);
  }
  for (const mapped of idMap.values()) {
    if (!normalizedOrder.includes(mapped)) normalizedOrder.push(mapped);
  }

  const mappedDefault = playlistState.defaultTrackId
    ? idMap.get(playlistState.defaultTrackId) || sanitizeCloudId(playlistState.defaultTrackId)
    : null;

  const updatedState: PlaylistState = {
    ...playlistState,
    order: normalizedOrder,
    defaultTrackId: mappedDefault,
  };

  await pushPlaylistConfigToCloud(updatedState);
  return pushedCount;
}

/**
 * Berlangganan pembaruan musik Cloud secara real-time ketika online (dibatasi `limit(50)`).
 */
export function subscribeCloudMusicUpdates(
  onSynced: (summary: CloudSyncSummary) => void
): () => void {
  let active = true;
  let timer: number | null = null;

  const schedulePull = () => {
    if (!active) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      void pullCloudMusicToLocal()
        .then((summary) => {
          if (active && summary.changed) {
            onSynced(summary);
          }
        })
        .catch(() => {
          // Kegagalan jaringan ditangani diam-diam agar mode offline tetap lancar
        });
    }, 500);
  };

  const tracksQuery = query(
    collection(db, TRACKS_COLLECTION),
    where('schemaVersion', '==', 1),
    limit(50)
  );

  const unsubTracks = onSnapshot(
    tracksQuery,
    () => schedulePull(),
    (error) => {
      if (isPermissionError(error)) {
        handleFirestoreError(error, OperationType.LIST, TRACKS_COLLECTION);
      }
    }
  );

  const unsubConfig = onSnapshot(
    doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID),
    () => schedulePull(),
    (error) => {
      if (isPermissionError(error)) {
        handleFirestoreError(error, OperationType.GET, `${CONFIG_COLLECTION}/${CONFIG_DOC_ID}`);
      }
    }
  );

  const handleOnline = () => schedulePull();
  window.addEventListener('online', handleOnline);

  return () => {
    active = false;
    if (timer !== null) window.clearTimeout(timer);
    unsubTracks();
    unsubConfig();
    window.removeEventListener('online', handleOnline);
  };
}
