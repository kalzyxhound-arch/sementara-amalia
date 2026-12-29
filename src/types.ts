export type AppSection =
  | 'beranda'
  | 'surat'
  | 'galeri'
  | 'pohon'
  | 'buku'
  | 'kapsul'
  | 'hitung-mundur'
  | 'musik'
  | 'terminal'
  | 'game'
  | 'chat'
  | 'admin';

export interface ThemeConfig {
  id: string;
  nama: string;
  deskripsi: string;
  bg: string;
  bgAlt: string;
  surface: string;
  surfaceSolid: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentStrong: string;
  accentInk: string;
  secondary: string;
  fog: string;
  skyTop: string;
  skyBottom: string;
  particleColor: string;
  groundColor: string;
  lightWarm: string;
  lightCool: string;
  particleType: string;
}

export interface BookPageData {
  pageNumber: number;
  chapterTitle: string;
  partLabel: string;
  isChapterStart: boolean;
  paragraphs: string[];
  wordCount: number;
}

export interface TocEntryData {
  title: string;
  partLabel: string;
  pageNumber: number;
}

export interface BookResponse {
  title: string;
  subtitle: string;
  totalPages: number;
  totalWords: number;
  pages: BookPageData[];
  toc: TocEntryData[];
}

export interface GalleryItem {
  id: string;
  judul: string;
  tanggal: string;
  src: string;
  cerita: string;
  tema: string;
}

export type MusicSourceType = 'apk-local' | 'device-upload' | 'online-url' | 'online-sync';

export interface MusicTrack {
  id: string;
  judul: string;
  artis: string;
  file: string;
  sourceType?: MusicSourceType;
  enabled?: boolean;
  isDefault?: boolean;
  originalFileName?: string;
  sizeBytes?: number;
  cloudUpdatedAt?: number;
}

export interface PlaylistTrackOverride {
  judul?: string;
  artis?: string;
  enabled?: boolean;
}

export interface PlaylistState {
  order: string[];
  deletedIds: string[];
  overrides: Record<string, PlaylistTrackOverride>;
  defaultTrackId: string | null;
  remotePlaylistUrl: string;
  updatedAt: number;
}
