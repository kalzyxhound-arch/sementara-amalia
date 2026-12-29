import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Music,
  Plus,
  RotateCcw,
  Shield,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type { GalleryItem, MusicTrack } from '../types';
import { getPreset, loadAISettings } from '../lib/directAi';
import {
  hasCustomAdminPassword,
  hasCustomGatePassword,
  resetPasswordsToDefault,
  updateAdminPassword,
  updateGatePassword,
  verifyAdminPassword,
} from '../lib/localAuth';
import {
  deleteLocalPhoto,
  deleteLocalTrack,
  loadLocalMedia,
  saveLocalPhoto,
  saveLocalTrack,
} from '../lib/localMediaStore';
import { PageHeader } from './PageHeader';

interface AdminPanelPageProps {
  onBack: () => void;
  onMediaUpdated: () => void;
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

function isSafeMediaUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith('/uploads/') || s.startsWith('/music/') || s.startsWith('/src/assets/')) {
    return !s.includes('..');
  }
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function AdminPanelPage({ onBack, onMediaUpdated }: AdminPanelPageProps) {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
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

  // Form Ganti Password Lokal
  const [newGatePw, setNewGatePw] = useState('');
  const [newAdminPw, setNewAdminPw] = useState('');
  const [pwCustomGate, setPwCustomGate] = useState(() => hasCustomGatePassword());
  const [pwCustomAdmin, setPwCustomAdmin] = useState(() => hasCustomAdminPassword());

  const localAiSettings = loadAISettings();

  const fetchCustomMedia = useCallback(async () => {
    try {
      const data = await loadLocalMedia();
      setPhotos(data.photos);
      setTracks(data.tracks);
    } catch {
      // Abaikan jika penyimpanan belum siap
    }
  }, []);

  useEffect(() => {
    void fetchCustomMedia();
  }, [fetchCustomMedia]);

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!password.trim()) {
      setAuthError('Masukkan password Admin terlebih dahulu.');
      return;
    }
    setAuthBusy(true);
    try {
      const matched = await verifyAdminPassword(password);
      if (!matched) {
        setAuthError('Password Admin belum cocok.');
        return;
      }
      setAuthenticated(true);
      setPassword('');
      await fetchCustomMedia();
    } catch {
      setAuthError('Gagal memverifikasi password Admin.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogout = () => {
    setAuthenticated(false);
    setFeedback(null);
  };

  const handleAddPhoto = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!photoJudul.trim()) {
      setFeedback({ type: 'err', text: 'Judul foto wajib diisi.' });
      return;
    }

    setPhotoBusy(true);
    try {
      let src = '';
      if (photoSource === 'file') {
        if (!photoFile) throw new Error('Pilih file gambar terlebih dahulu.');
        if (photoFile.size > 4 * 1024 * 1024) {
          throw new Error('Ukuran foto maksimal 4 MB.');
        }
        src = await readFileAsDataUrl(photoFile);
      } else {
        if (!isSafeMediaUrl(photoUrl)) {
          throw new Error('Masukkan URL gambar http:// atau https:// yang valid.');
        }
        src = photoUrl.trim();
      }

      const item: GalleryItem = {
        id: `local-photo-${Date.now()}`,
        judul: photoJudul.trim().slice(0, 80),
        tanggal: photoTanggal.trim().slice(0, 40) || new Date().toLocaleDateString('id-ID'),
        tema: photoTema.trim().slice(0, 40) || 'Galaksi',
        cerita: photoCerita.trim().slice(0, 500) || 'Momen tersimpan dari halaman Admin.',
        src,
      };
      await saveLocalPhoto(item);

      setPhotoJudul('');
      setPhotoTanggal('');
      setPhotoCerita('');
      setPhotoUrl('');
      setPhotoFile(null);
      setFeedback({ type: 'ok', text: `Foto "${item.judul}" tersimpan di perangkat dan tampil di Galeri 3D.` });
      await fetchCustomMedia();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan foto.' });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleDeletePhoto = async (id: string, judul: string) => {
    setFeedback(null);
    try {
      await deleteLocalPhoto(id);
      setFeedback({ type: 'ok', text: `Foto "${judul}" dihapus dari perangkat.` });
      await fetchCustomMedia();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus foto.' });
    }
  };

  const handleAddMusic = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!musicJudul.trim()) {
      setFeedback({ type: 'err', text: 'Judul lagu wajib diisi.' });
      return;
    }

    setMusicBusy(true);
    try {
      let file = '';
      if (musicSource === 'file') {
        if (!musicFile) throw new Error('Pilih file audio (MP3/M4A/WAV/OGG) terlebih dahulu.');
        if (musicFile.size > 12 * 1024 * 1024) {
          throw new Error('Ukuran file audio maksimal 12 MB.');
        }
        file = await readFileAsDataUrl(musicFile);
      } else {
        if (!isSafeMediaUrl(musicUrl)) {
          throw new Error('Masukkan URL audio http:// atau https:// yang valid.');
        }
        file = musicUrl.trim();
      }

      const track: MusicTrack = {
        id: `local-track-${Date.now()}`,
        judul: musicJudul.trim().slice(0, 80),
        artis: musicArtis.trim().slice(0, 60) || 'Pilihan Felix',
        file,
      };
      await saveLocalTrack(track);

      setMusicJudul('');
      setMusicArtis('');
      setMusicUrl('');
      setMusicFile(null);
      setFeedback({ type: 'ok', text: `Lagu "${track.judul}" tersimpan di perangkat dan tampil di Ruang Musik.` });
      await fetchCustomMedia();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan lagu.' });
    } finally {
      setMusicBusy(false);
    }
  };

  const handleDeleteMusic = async (id: string, judul: string) => {
    setFeedback(null);
    try {
      await deleteLocalTrack(id);
      setFeedback({ type: 'ok', text: `Lagu "${judul}" dihapus dari Ruang Musik.` });
      await fetchCustomMedia();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus lagu.' });
    }
  };

  const handleUpdateGatePw = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await updateGatePassword(newGatePw);
      setNewGatePw('');
      setPwCustomGate(true);
      setFeedback({ type: 'ok', text: 'Password gerbang berhasil diganti di perangkat ini (disimpan sebagai hash SHA-256).' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengganti password gerbang.' });
    }
  };

  const handleUpdateAdminPw = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await updateAdminPassword(newAdminPw);
      setNewAdminPw('');
      setPwCustomAdmin(true);
      setFeedback({ type: 'ok', text: 'Password Admin berhasil diganti di perangkat ini (disimpan sebagai hash SHA-256).' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengganti password Admin.' });
    }
  };

  const handleResetPasswords = () => {
    resetPasswordsToDefault();
    setPwCustomGate(false);
    setPwCustomAdmin(false);
    setFeedback({ type: 'ok', text: 'Password gerbang & Admin dikembalikan ke bawaan aplikasi.' });
  };

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Halaman Admin"
        subtitle="Kelola foto, musik, password lokal & status AI (offline)"
        onBack={onBack}
      />

      {/* Offline Login Screen */}
      {!authenticated && (
        <div className="surface-solid rounded-2xl p-6 sm:p-8 max-w-md mx-auto shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-white/10">
              <Shield className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold leading-tight">Masuk Admin</h2>
              <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                Diverifikasi langsung di perangkat (hash SHA-256, bisa offline)
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-3.5">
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
                  placeholder="Masukkan password Admin"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  autoComplete="current-password"
                />
              </div>
            </div>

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
              <span>{authBusy ? 'Memeriksa...' : 'Buka Panel Admin'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Authenticated Offline Admin Dashboard */}
      {authenticated && (
        <div className="space-y-4">
          <div className="surface-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                <Shield className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
              </div>
              <div>
                <p className="text-sm font-semibold">Sesi Admin Aktif (Lokal / Offline)</p>
                <p className="text-[11px]" style={{ color: 'var(--theme-text-muted)' }}>
                  {photos.length} foto tambahan · {tracks.length} lagu tambahan · AI{' '}
                  {localAiSettings ? getPreset(localAiSettings.provider).label : 'Belum diatur'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Admin</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'foto' as AdminTab, label: 'Foto Galeri', Icon: ImageIcon },
              { id: 'musik' as AdminTab, label: 'Musik', Icon: Music },
              { id: 'status' as AdminTab, label: 'Password & AI', Icon: Cpu },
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
              role="alert"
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
                  <div key="photo-source-file">
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      File Gambar (JPG, PNG, WebP, GIF · maksimal 4 MB)
                    </label>
                    <input
                      key="photo-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                      className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-white/15 file:text-white file:cursor-pointer"
                    />
                  </div>
                ) : (
                  <div key="photo-source-url">
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      URL Gambar (https://...)
                    </label>
                    <input
                      key="photo-url-input"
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
                  <span>{photoBusy ? 'Menyimpan...' : 'Simpan Foto ke Perangkat'}</span>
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
                  <div key="music-source-file">
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      File Audio (MP3, M4A, WAV, OGG, WebM · maksimal 12 MB)
                    </label>
                    <input
                      key="music-file-input"
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/webm"
                      onChange={(e) => setMusicFile(e.target.files?.[0] || null)}
                      className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-white/15 file:text-white file:cursor-pointer"
                    />
                  </div>
                ) : (
                  <div key="music-source-url">
                    <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                      URL File Audio (https://... .mp3)
                    </label>
                    <input
                      key="music-url-input"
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
                  <span>{musicBusy ? 'Menyimpan...' : 'Simpan Lagu ke Perangkat'}</span>
                </button>
              </form>

              <div className="surface-panel rounded-2xl p-4 space-y-3">
                <h4 className="text-sm font-semibold">Daftar Lagu Tersimpan ({tracks.length})</h4>
                {tracks.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                    Belum ada lagu. Tambahkan lagu lewat formulir di atas agar muncul di Ruang Musik.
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
                            {t.artis}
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

          {/* TAB 3: PASSWORD LOKAL & STATUS AI */}
          {tab === 'status' && (
            <div className="space-y-4">
              <div className="surface-panel rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                  <h3 className="font-display text-2xl font-semibold">Ganti Password (Offline)</h3>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  Password disimpan sebagai hash SHA-256 + salt di perangkat ini (bukan teks asli).
                </p>

                <form onSubmit={handleUpdateGatePw} className="space-y-2">
                  <label className="block text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                    Password Gerbang Baru {pwCustomGate ? '(kustom aktif)' : '(memakai bawaan)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={newGatePw}
                      onChange={(e) => setNewGatePw(e.target.value)}
                      placeholder="Minimal 4 karakter"
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] px-4 rounded-xl btn-accent text-xs font-semibold cursor-pointer"
                    >
                      Simpan
                    </button>
                  </div>
                </form>

                <form onSubmit={handleUpdateAdminPw} className="space-y-2">
                  <label className="block text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                    Password Admin Baru {pwCustomAdmin ? '(kustom aktif)' : '(memakai bawaan)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={newAdminPw}
                      onChange={(e) => setNewAdminPw(e.target.value)}
                      placeholder="Minimal 4 karakter"
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] px-4 rounded-xl btn-accent text-xs font-semibold cursor-pointer"
                    >
                      Simpan
                    </button>
                  </div>
                </form>

                {(pwCustomGate || pwCustomAdmin) && (
                  <button
                    type="button"
                    onClick={handleResetPasswords}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Kembalikan ke Password Bawaan</span>
                  </button>
                )}
              </div>

              <div className="surface-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Cpu className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                    <h3 className="font-display text-2xl font-semibold">Status AI Bintang</h3>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      localAiSettings
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {localAiSettings ? getPreset(localAiSettings.provider).label : 'Belum diatur'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  {localAiSettings
                    ? `Chat Bintang langsung memanggil ${getPreset(localAiSettings.provider).label} memakai API key yang disimpan di menu Pengaturan AI.`
                    : 'Buka halaman Chat Bintang → tombol Pengaturan AI untuk memasukkan penyedia dan API key langsung di perangkat ini.'}
                </p>
              </div>

              <div className="surface-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                  <h3 className="font-display text-2xl font-semibold">Mode Aplikasi Offline</h3>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  Login, buku 3D, galeri, pohon 30 alasan, musik, terminal 3D, game, dan penyimpanan foto/musik tambahan semuanya berjalan penuh di dalam perangkat tanpa bergantung pada endpoint <span className="font-mono">/api</span>.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
