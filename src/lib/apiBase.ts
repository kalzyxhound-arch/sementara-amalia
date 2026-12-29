/**
 * Helper URL backend untuk mode web (same-origin) maupun APK Android (Capacitor).
 *
 * Saat build web biasa, VITE_API_BASE_URL kosong sehingga semua request memakai path relatif (/api/...).
 * Saat build APK Android di GitHub Actions, set variable/secret API_BASE_URL ke URL HTTPS backend publik
 * (misalnya URL Publish / Cloud Run / Railway / Render) agar seluruh pengguna APK langsung terhubung
 * ke AI Bintang, Gerbang Password, Buku 3D, Foto Galeri, dan Musik tanpa menaruh API key di dalam APK.
 */
const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim();

export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export function resolveMediaUrl(src: string): string {
  if (!src) return src;
  if (API_BASE_URL && (src.startsWith('/uploads/') || src.startsWith('/music/'))) {
    return `${API_BASE_URL}${src}`;
  }
  return src;
}
