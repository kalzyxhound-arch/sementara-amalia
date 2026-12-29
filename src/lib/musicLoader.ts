import { MUSIK_LIST } from '@/config.js';
import type { MusicTrack } from '../types';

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
      });
      return;
    }

    const wantedName = extractMusicFileName(rawFile);
    const exactDiskName = exactByLower.get(wantedName.toLowerCase());
    if (!exactDiskName) {
      // File lokal tidak ditemukan di public/music/, jangan tampilkan entri mati.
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
    });
  }

  return resolved;
}
