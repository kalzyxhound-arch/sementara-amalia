import { MUSIK_LIST } from '@/config.js';
import type { MusicSourceType, MusicTrack, PlaylistState } from '../types';

declare const __BUNDLED_MUSIC_FILES__: string[];

function encodeRelativeMusicPath(exactFileName: string): string {
  const clean = exactFileName.replace(/^\/+/, '');
  const encoded = clean
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
  return `./music/${encoded}`;
}

function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '').trim() || fileName;
}

function extractMusicFileName(rawFile: string): string {
  const normalized = rawFile.trim().replace(/\\/g, '/');
  const stripped = normalized
    .replace(/^\.?\//, '')
    .replace(/^public\/music\//i, '')
    .replace(/^music\//i, '');
  const parts = stripped.split('/');
  return parts[parts.length - 1] || stripped;
}

function isExternalOrDataUrl(rawFile: string): boolean {
  return /^(?:https?:|data:|blob:)/i.test(rawFile.trim());
}

export function inferTrackSourceType(track: MusicTrack): MusicSourceType {
  if (track.sourceType) return track.sourceType;
  const f = (track.file || '').trim();
  if (/^data:/i.test(f)) return 'device-upload';
  if (/^https?:\/\//i.test(f)) return 'online-url';
  return 'apk-local';
}

export function describeTrackLocation(track: MusicTrack): {
  badge: string;
  location: string;
  sourceType: MusicSourceType;
} {
  const sourceType = inferTrackSourceType(track);
  if (sourceType === 'apk-local') {
    const fileName = track.originalFileName || decodeURIComponent(extractMusicFileName(track.file));
    return {
      sourceType,
      badge: 'Lokal APK',
      location: `assets/public/music/${fileName}`,
    };
  }
  if (sourceType === 'device-upload') {
    const name = track.originalFileName || 'File audio upload';
    const sizeKb = track.sizeBytes ? ` · ${(track.sizeBytes / (1024 * 1024)).toFixed(2)} MB` : '';
    const synced = Boolean(track.cloudUpdatedAt);
    return {
      sourceType,
      badge: synced ? 'Tersinkron Cloud' : 'Lokal saja (belum ke Cloud)',
      location: `${name}${sizeKb}${synced ? ' · Cloud + Offline APK' : ' · IndexedDB browser ini saja'}`,
    };
  }
  if (sourceType === 'online-sync') {
    return {
      sourceType,
      badge: 'Playlist Online',
      location: track.file,
    };
  }
  return {
    sourceType,
    badge: track.cloudUpdatedAt ? 'URL Online (Cloud)' : 'URL Online (Lokal)',
    location: track.file,
  };
}

/**
 * Menggabungkan daftar lagu di `config.js` dengan file audio nyata yang ada di `public/music/`,
 * mencocokkan nama file secara akurat (termasuk huruf besar-kecil) dan menghasilkan path relatif
 * `./music/...` yang berjalan langsung di Capacitor APK tanpa `/api` atau URL server.
 */
export function loadBundledMusicTracks(): MusicTrack[] {
  const diskFiles =
    typeof __BUNDLED_MUSIC_FILES__ !== 'undefined' && Array.isArray(__BUNDLED_MUSIC_FILES__)
      ? __BUNDLED_MUSIC_FILES__
      : [];

  const exactByLower = new Map<string, string>();
  for (const name of diskFiles) {
    exactByLower.set(name.toLowerCase(), name);
  }

  const configured = Array.isArray(MUSIK_LIST) ? (MUSIK_LIST as Partial<MusicTrack>[]) : [];
  const resolved: MusicTrack[] = [];
  const matchedLower = new Set<string>();

  configured.forEach((item, index) => {
    const rawFile = typeof item?.file === 'string' ? item.file.trim() : '';
    if (!rawFile) return;

    if (isExternalOrDataUrl(rawFile)) {
      resolved.push({
        id: typeof item.id === 'string' && item.id ? item.id : `config-${index + 1}`,
        judul: typeof item.judul === 'string' && item.judul ? item.judul : `Lagu ${index + 1}`,
        artis: typeof item.artis === 'string' ? item.artis : '',
        file: rawFile,
        sourceType: /^data:/i.test(rawFile) ? 'device-upload' : 'online-url',
        enabled: item.enabled !== false,
        isDefault: Boolean(item.isDefault),
      });
      return;
    }

    const wantedName = extractMusicFileName(rawFile);
    const exactDiskName = exactByLower.get(wantedName.toLowerCase());
    if (!exactDiskName) {
      return;
    }

    matchedLower.add(exactDiskName.toLowerCase());
    const judul =
      typeof item.judul === 'string' && item.judul.trim() && !/^\[JUDUL \d+\]$/i.test(item.judul.trim())
        ? item.judul.trim()
        : titleFromFileName(exactDiskName);

    resolved.push({
      id: typeof item.id === 'string' && item.id ? item.id : `music-${exactDiskName}`,
      judul,
      artis: typeof item.artis === 'string' && item.artis ? item.artis : 'Musik Semesta Amalia',
      file: encodeRelativeMusicPath(exactDiskName),
      sourceType: 'apk-local',
      originalFileName: exactDiskName,
      enabled: item.enabled !== false,
      isDefault: Boolean(item.isDefault),
    });
  });

  // Tambahkan otomatis file audio di public/music/ yang belum tercantum di config.js
  for (const exactDiskName of diskFiles) {
    if (matchedLower.has(exactDiskName.toLowerCase())) continue;
    resolved.push({
      id: `bundled-${exactDiskName}`,
      judul: titleFromFileName(exactDiskName),
      artis: 'Musik Semesta Amalia',
      file: encodeRelativeMusicPath(exactDiskName),
      sourceType: 'apk-local',
      originalFileName: exactDiskName,
      enabled: true,
    });
  }

  return resolved;
}

export interface ManagedPlaylistResult {
  allTracks: MusicTrack[];
  playableTracks: MusicTrack[];
  defaultPlayIndex: number;
}

/**
 * Menggabungkan lagu bawaan APK + lagu tersimpan perangkat/online dengan status permanen
 * (penghapusan, urutan, nama editan, aktif/nonaktif, dan lagu default).
 */
export function buildManagedPlaylist(
  bundledTracks: MusicTrack[],
  customTracks: MusicTrack[],
  playlistState?: PlaylistState | null
): ManagedPlaylistResult {
  const deletedSet = new Set(playlistState?.deletedIds || []);
  const overrides = playlistState?.overrides || {};
  const order = playlistState?.order || [];
  const defaultTrackId = playlistState?.defaultTrackId || null;

  const byId = new Map<string, MusicTrack>();
  const combinedRaw = [...bundledTracks, ...customTracks];

  for (const raw of combinedRaw) {
    if (!raw?.id || deletedSet.has(raw.id)) continue;
    const ov = overrides[raw.id];
    const sourceType = inferTrackSourceType(raw);
    const enabled = ov?.enabled !== undefined ? ov.enabled : raw.enabled !== false;
    const track: MusicTrack = {
      ...raw,
      sourceType,
      judul: ov?.judul !== undefined && ov.judul.trim() ? ov.judul.trim() : raw.judul,
      artis: ov?.artis !== undefined ? ov.artis : raw.artis,
      enabled,
      isDefault: raw.id === defaultTrackId,
    };
    byId.set(track.id, track);
  }

  const ordered: MusicTrack[] = [];
  const seen = new Set<string>();
  for (const id of order) {
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      ordered.push(found);
      seen.add(id);
    }
  }
  for (const [id, track] of byId.entries()) {
    if (!seen.has(id)) {
      ordered.push(track);
      seen.add(id);
    }
  }

  const playableTracks = ordered.filter((t) => t.enabled !== false);
  let defaultPlayIndex = 0;
  if (defaultTrackId && playableTracks.length > 0) {
    const idx = playableTracks.findIndex((t) => t.id === defaultTrackId);
    if (idx >= 0) defaultPlayIndex = idx;
  }

  return {
    allTracks: ordered,
    playableTracks,
    defaultPlayIndex,
  };
}
