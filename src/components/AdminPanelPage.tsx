import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Cpu,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Music,
  Plus,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  AlertCircle,
  Link2,
} from 'lucide-react';
import type { GalleryItem, MusicTrack } from '../types';
import { apiUrl, resolveMediaUrl } from '../lib/apiBase';
import { PageHeader } from './PageHeader';

interface AdminPanelPageProps {
  onBack: () => void;
  onMediaUpdated: () => void;
}

interface AdminStatus {
  loading: boolean;
  offlineStatic: boolean;
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
  aiConfigured: boolean;
  customPhotoCount: number;
  customMusicCount: number;
}

type AdminTab = 'foto' | 'musik' | 'status';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export function AdminPanelPage({ onBack, onMediaUpdated }: AdminPanelPageProps) {
  // Token Admin hanya disimpan di memori JS (tidak pernah ke localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatus>({
    loading: true,
    offlineStatic: false,
    configured: true,
    envManaged: false,
    authenticated: false,
    aiConfigured: false,
    customPhotoCount: 0,
    customMusicCount: 0,
  });

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('foto');
  const [photos, setPhotos] = useState<GalleryItem[]>([]);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form Foto
  const [photoSource, setPhotoSource] = useState<'file' | 'url'>('file');
  const [photoJudul, setPhotoJudul] = useState('');
  const [photoTanggal, setPhotoTanggal] = useState('');
  const [photoTema, setPhotoTema] = useState('Galaksi');
  const [photoCerita, setPhotoCerita] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Form Musik
  const [musicSource, setMusicSource] = useState<'file' | 'url'>('file');
  const [musicJudul, setMusicJudul] = useState('');
  const [musicArtis, setMusicArtis] = useState('');
  const [musicUrl, setMusicUrl] = useState('');
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [musicBusy, setMusicBusy] = useState(false);

  const fetchStatus = useCallback(async (tokenOverride?: string | null) => {
    const t = tokenOverride !== undefined ? tokenOverride : adminToken;
    try {
      const headers: Record<string, string> = {};
      if (t) headers.Authorization = `Bearer ${t}`;
      const res = await fetch(apiUrl('/api/admin/status'), { headers });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setStatus((prev) => ({ ...prev, loading: false, offlineStatic: true }));
        return;
      }
      const data = await res.json();
      setStatus({
        loading: false,
        offlineStatic: false,
        configured: Boolean(data?.configured),
        envManaged: Boolean(data?.envManaged),
        authenticated: Boolean(data?.authenticated),
        aiConfigured: Boolean(data?.aiConfigured),
        customPhotoCount: Number(data?.customPhotoCount) || 0,
        customMusicCount: Number(data?.customMusicCount) || 0,
      });
    } catch {
      setStatus((prev) => ({ ...prev, loading: false, offlineStatic: true }));
    }
  }, [adminToken]);

  const fetchCustomMedia = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/media'));
      if (!res.ok) return;
      const data = await res.json();
      setPhotos(
        Array.isArray(data?.photos)
          ? data.photos.map((p: GalleryItem) => ({ ...p, src: resolveMediaUrl(p.src) }))
          : []
      );
      setTracks(
        Array.isArray(data?.tracks)
          ? data.tracks.map((t: MusicTrack) => ({ ...t, file: resolveMediaUrl(t.file) }))
          : []
      );
    } catch {
      // Abaikan jika server sedang offline
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
    void fetchCustomMedia();
  }, [fetchStatus, fetchCustomMedia]);

  const handleAdminSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.trim().length < 4) {
      setAuthError('Password Admin minimal 4 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Konfirmasi password belum cocok.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(apiUrl('/api/admin/setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal mengatur password Admin.');
      setAdminToken(data.token);
      setPassword('');
      setConfirmPassword('');
      await fetchStatus(data.token);
      await fetchCustomMedia();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengatur password Admin.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!password.trim()) {
      setAuthError('Masukkan password Admin terlebih dahulu.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Password Admin belum cocok.');
      setAdminToken(data.token);
      setPassword('');
      await fetchStatus(data.token);
      await fetchCustomMedia();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Password Admin belum cocok.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      await fetch(apiUrl('/api/admin/logout'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setFeedback(null);
    await fetchStatus(null);
  };

  const handleAddPhoto = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFeedback(null);
    if (!photoJudul.trim()) {
      setFeedback({ type: 'err', text: 'Judul foto wajib diisi.' });
      return;
    }

    setPhotoBusy(true);
    try {
      let fileDataUrl = '';
      if (photoSource === 'file') {
        if (!photoFile) throw new Error('Pilih file gambar terlebih dahulu.');
        if (photoFile.size > 4 * 1024 * 1024) {
          throw new Error('Ukuran foto maksimal 4 MB.');
        }
        fileDataUrl = await readFileAsDataUrl(photoFile);
      } else if (!photoUrl.trim()) {
        throw new Error('Masukkan URL gambar terlebih dahulu.');
      }

      const res = await fetch(apiUrl('/api/admin/photos'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          judul: photoJudul.trim(),
          tanggal: photoTanggal.trim(),
          tema: photoTema.trim() || 'Galaksi',
          cerita: photoCerita.trim(),
          url: photoSource === 'url' ? photoUrl.trim() : '',
          fileDataUrl: photoSource === 'file' ? fileDataUrl : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menyimpan foto.');

      setPhotoJudul('');
      setPhotoTanggal('');
      setPhotoCerita('');
      setPhotoUrl('');
      setPhotoFile(null);
      setFeedback({ type: 'ok', text: `Foto "${data.photo.judul}" berhasil ditambahkan ke Galeri 3D.` });
      await fetchCustomMedia();
      await fetchStatus();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan foto.' });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleDeletePhoto = async (id: string, judul: string) => {
    if (!adminToken) return;
    setFeedback(null);
    try {
      const res = await fetch(apiUrl(`/api/admin/photos/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menghapus foto.');
      setFeedback({ type: 'ok', text: `Foto "${judul}" dihapus dari Galeri 3D.` });
      await fetchCustomMedia();
      await fetchStatus();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus foto.' });
    }
  };

  const handleAddMusic = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFeedback(null);
    if (!musicJudul.trim()) {
      setFeedback({ type: 'err', text: 'Judul lagu wajib diisi.' });
      return;
    }

    setMusicBusy(true);
    try {
      let fileDataUrl = '';
      if (musicSource === 'file') {
        if (!musicFile) throw new Error('Pilih file audio (MP3/M4A/WAV/OGG) terlebih dahulu.');
        if (musicFile.size > 12 * 1024 * 1024) {
          throw new Error('Ukuran file audio maksimal 12 MB.');
        }
        fileDataUrl = await readFileAsDataUrl(musicFile);
      } else if (!musicUrl.trim()) {
        throw new Error('Masukkan URL audio terlebih dahulu.');
      }

      const res = await fetch(apiUrl('/api/admin/music'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          judul: musicJudul.trim(),
          artis: musicArtis.trim() || 'Pilihan Felix',
          url: musicSource === 'url' ? musicUrl.trim() : '',
          fileDataUrl: musicSource === 'file' ? fileDataUrl : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menyimpan lagu.');

      setMusicJudul('');
      setMusicArtis('');
      setMusicUrl('');
      setMusicFile(null);
      setFeedback({ type: 'ok', text: `Lagu "${data.track.judul}" ditambahkan ke Ruang Musik.` });
      await fetchCustomMedia();
      await fetchStatus();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan lagu.' });
    } finally {
      setMusicBusy(false);
    }
  };

  const handleDeleteMusic = async (id: string, judul: string) => {
    if (!adminToken) return;
    setFeedback(null);
    try {
      const res = await fetch(apiUrl(`/api/admin/music/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menghapus lagu.');
      setFeedback({ type: 'ok', text: `Lagu "${judul}" dihapus dari Ruang Musik.` });
      await fetchCustomMedia();
      await fetchStatus();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus lagu.' });
    }
  };

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Halaman Admin"
        subtitle="Kelola foto galeri, musik, serta cek status AI & build APK"
        onBack={onBack}
      />

      {status.loading && (
        <div className="surface-panel rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--theme-text-muted)' }}>
          Memeriksa status Admin server...
        </div>
      )}

      {!status.loading && status.offlineStatic && (
        <div className="surface-solid rounded-2xl p-6 space-y-3 border border-amber-300/25">
          <div className="flex items-center gap-2 text-amber-200 font-semibold text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Backend server tidak aktif (Mode Statis / GitHub Pages)</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
            Penambahan foto/musik lewat halaman Admin dan pembacaan status AI membutuhkan server Node.js/Express (<span className="font-mono">server.ts</span>). Saat dijalankan di GitHub Pages atau APK tanpa <span className="font-mono">server.url</span>, tambahkan foto & musik melalui <span className="font-mono">config.js</span> dan folder <span className="font-mono">public/music/</span> sebelum build ulang.
          </p>
        </div>
      )}

      {/* Login / Setup Screen */}
      {!status.loading && !status.offlineStatic && !status.authenticated && (
        <div className="surface-solid rounded-2xl p-6 sm:p-8 max-w-md mx-auto shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-white/10">
              <Shield className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold leading-tight">
                {status.configured ? 'Masuk Admin' : 'Atur Password Admin'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                {status.configured
                  ? status.envManaged
                    ? 'Diverifikasi lewat ADMIN_PASSWORD di server'
                    : 'Masukkan password Admin yang sudah diatur'
                  : 'Password tidak disimpan langsung di kode program.'}
              </p>
            </div>
          </div>

          <form
            onSubmit={status.configured ? handleAdminLogin : handleAdminSetup}
            className="space-y-3.5"
          >
            <div>
              <label htmlFor="admin-pw" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                Password Admin
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  id="admin-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  autoComplete={status.configured ? 'current-password' : 'new-password'}
                />
              </div>
            </div>

            {!status.configured && (
              <div>
                <label htmlFor="admin-pw-confirm" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                  Ulangi Password Admin
                </label>
                <input
                  id="admin-pw-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  autoComplete="new-password"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/25 rounded-xl px-3.5 py-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[46px] rounded-xl btn-accent text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {authBusy
                  ? 'Memproses...'
                  : status.configured
                  ? 'Buka Panel Admin'
                  : 'Simpan & Masuk Admin'}
              </span>
            </button>
          </form>

          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
            Untuk produksi/hosting permanen, atur variabel <span className="font-mono">ADMIN_PASSWORD</span> pada panel Secrets / Environment Variables server agar tetap aktif setelah server restart.
          </p>
        </div>
      )}

      {/* Authenticated Admin Dashboard */}
      {!status.loading && !status.offlineStatic && status.authenticated && (
        <div className="space-y-4">
          {/* Top summary & logout */}
          <div className="surface-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                <Shield className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
              </div>
              <div>
                <p className="text-sm font-semibold">Sesi Admin Aktif</p>
                <p className="text-[11px]" style={{ color: 'var(--theme-text-muted)' }}>
                  {photos.length} foto tambahan · {tracks.length} lagu tambahan · AI {status.aiConfigured ? 'Aktif' : 'Nonaktif'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleAdminLogout()}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Admin</span>
            </button>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'foto' as AdminTab, label: 'Foto Galeri', Icon: ImageIcon },
              { id: 'musik' as AdminTab, label: 'Musik', Icon: Music },
              { id: 'status' as AdminTab, label: 'Status AI & APK', Icon: Cpu },
            ].map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setFeedback(null);
                  }}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    active ? 'btn-accent' : 'surface-panel hover:opacity-90'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs flex items-center gap-2 border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/30 text-rose-100'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* TAB 1: FOTO GALERI */}
          {tab === 'foto' && (
            <div className="space-y-4">
              <form onSubmit={handleAddPhoto} className="surface-panel rounded-2xl p-5 space-y-4">
                <h3 className="font-display text-2xl font-semibold">Tambah Foto ke Galeri 3D</h3>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPhotoSource('file')}
                    className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      photoSource === 'file' ? 'btn-accent' : 'bg-white/10'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload File (≤ 4 MB)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoSource('url')}
                    className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      photoSource === 'url' ? 'btn-accent' : 'bg-white/10'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Pakai URL</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      Judul Foto *
                    </label>
                    <input
                      type="text"
                      value={photoJudul}
                      onChange={(e) => setPhotoJudul(e.target.value)}
                      placeholder="Contoh: Sore di Pantai"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      Tanggal (opsional)
                    </label>
                    <input
                      type="text"
                      value={photoTanggal}
                      onChange={(e) => setPhotoTanggal(e.target.value)}
                      placeholder="Contoh: 14 Feb 2026"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                    Tema / Kategori
                  </label>
                  <input
                    type="text"
                    value={photoTema}
                    onChange={(e) => setPhotoTema(e.target.value)}
                    placeholder="Galaksi, Sakura, Kenangan..."
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                    Cerita Singkat
                  </label>
                  <textarea
                    rows={2}
                    value={photoCerita}
                    onChange={(e) => setPhotoCerita(e.target.value)}
                    placeholder="Cerita di balik foto ini..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  />
                </div>

                {photoSource === 'file' ? (
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      File Gambar (JPG, PNG, WebP, GIF · maksimal 4 MB)
                    </label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                      className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-white/15 file:text-white file:cursor-pointer"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      URL Gambar (https://...)
                    </label>
                    <input
                      type="url"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="https://example.com/foto.jpg"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={photoBusy}
                  className="min-h-[44px] px-5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{photoBusy ? 'Menyimpan...' : 'Simpan Foto ke Galeri'}</span>
                </button>
              </form>

              <div className="surface-panel rounded-2xl p-4 space-y-3">
                <h4 className="text-sm font-semibold">Foto Tambahan Tersimpan ({photos.length})</h4>
                {photos.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                    Belum ada foto tambahan. Foto bawaan dari <span className="font-mono">config.js</span> tetap tampil utuh di Galeri 3D.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {photos.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-black/25 border border-white/10"
                      >
                        <img
                          src={p.src}
                          alt={p.judul}
                          referrerPolicy="no-referrer"
                          className="w-14 h-12 rounded-lg object-cover shrink-0 bg-black/40"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{p.judul}</p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--theme-text-muted)' }}>
                            {p.tema} · {p.tanggal}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(p.id, p.judul)}
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 flex items-center justify-center shrink-0 cursor-pointer"
                          aria-label={`Hapus ${p.judul}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MUSIK */}
          {tab === 'musik' && (
            <div className="space-y-4">
              <form onSubmit={handleAddMusic} className="surface-panel rounded-2xl p-5 space-y-4">
                <h3 className="font-display text-2xl font-semibold">Tambah Lagu ke Ruang Musik</h3>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMusicSource('file')}
                    className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      musicSource === 'file' ? 'btn-accent' : 'bg-white/10'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Audio (≤ 12 MB)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMusicSource('url')}
                    className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      musicSource === 'url' ? 'btn-accent' : 'bg-white/10'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Pakai URL</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      Judul Lagu *
                    </label>
                    <input
                      type="text"
                      value={musicJudul}
                      onChange={(e) => setMusicJudul(e.target.value)}
                      placeholder="Contoh: Perfect"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      Artis (opsional)
                    </label>
                    <input
                      type="text"
                      value={musicArtis}
                      onChange={(e) => setMusicArtis(e.target.value)}
                      placeholder="Contoh: Ed Sheeran"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                </div>

                {musicSource === 'file' ? (
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      File Audio (MP3, M4A, WAV, OGG, WebM · maksimal 12 MB)
                    </label>
                    <input
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/webm"
                      onChange={(e) => setMusicFile(e.target.files?.[0] || null)}
                      className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-white/15 file:text-white file:cursor-pointer"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      URL File Audio (https://... .mp3)
                    </label>
                    <input
                      type="url"
                      value={musicUrl}
                      onChange={(e) => setMusicUrl(e.target.value)}
                      placeholder="https://example.com/lagu.mp3"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={musicBusy}
                  className="min-h-[44px] px-5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{musicBusy ? 'Mengunggah...' : 'Simpan Lagu ke Playlist'}</span>
                </button>
              </form>

              <div className="surface-panel rounded-2xl p-4 space-y-3">
                <h4 className="text-sm font-semibold">Lagu Tambahan Tersimpan ({tracks.length})</h4>
                {tracks.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                    Belum ada lagu tambahan. Playlist bawaan dari <span className="font-mono">config.js</span> tetap tersedia.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {tracks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center gap-3 p-3 rounded-xl bg-black/25 border border-white/10"
                      >
                        <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                          <Music className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{t.judul}</p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--theme-text-muted)' }}>
                            {t.artis} · <span className="font-mono">{t.file}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMusic(t.id, t.judul)}
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 flex items-center justify-center shrink-0 cursor-pointer"
                          aria-label={`Hapus ${t.judul}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: STATUS AI & APK */}
          {tab === 'status' && (
            <div className="space-y-4">
              <div className="surface-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Cpu className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                    <h3 className="font-display text-2xl font-semibold">Status AI Bintang</h3>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      status.aiConfigured
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {status.aiConfigured ? 'Aktif' : 'Tidak aktif'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  {status.aiConfigured
                    ? 'Layanan Chat Bintang sudah terhubung di server dan bisa langsung dipakai oleh member tanpa pesan tambahan.'
                    : 'Layanan Chat Bintang saat ini belum terhubung ke server.'}
                </p>
              </div>

              <div className="surface-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                  <h3 className="font-display text-2xl font-semibold">Build APK Otomatis di GitHub</h3>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  Workflow <span className="font-mono">.github/workflows/build-android-apk.yml</span> sudah tersedia untuk membangun file <span className="font-mono">.apk</span> langsung di GitHub Actions tanpa Android Studio:
                </p>
                <ol className="list-decimal list-inside text-xs space-y-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                  <li>Push seluruh proyek ke branch <span className="font-mono">main</span> di repository GitHub kamu.</li>
                  <li>Buka tab <strong>Actions</strong> lalu pilih workflow <strong>Build Android APK</strong>.</li>
                  <li>Setelah selesai, unduh artifact <strong>Semesta-Amalia-APK</strong>.</li>
                  <li>Ekstrak file zip lalu langsung pasang <span className="font-mono">app-debug.apk</span> di HP Android.</li>
                </ol>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
