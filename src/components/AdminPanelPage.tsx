import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Cpu,
  Download,
  Edit3,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Music,
  Pause,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  ADMIN_CLOUD_EMAIL,
  consumeCloudRedirectResult,
  deleteTrackInCloud,
  isAuthorizedCloudAdmin,
  MAX_CLOUD_AUDIO_BYTES,
  pullCloudMusicToLocal,
  pushAllLocalTracksToCloud,
  pushPlaylistConfigToCloud,
  pushTrackMetadataUpdateToCloud,
  pushTrackToCloud,
  signInCloudAdmin,
  signOutCloudAdmin,
} from '../lib/cloudMusicSync';
import type { GalleryItem, MusicTrack, PlaylistState } from '../types';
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
  DEFAULT_PLAYLIST_STATE,
  deleteLocalPhoto,
  deleteLocalTrack,
  loadLocalMedia,
  saveLocalPhoto,
  saveLocalTrack,
  savePlaylistState,
  syncRemotePlaylistTracks,
} from '../lib/localMediaStore';
import {
  buildManagedPlaylist,
  describeTrackLocation,
  loadBundledMusicTracks,
} from '../lib/musicLoader';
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

  // Form Musik & Pengelolaan Playlist
  const [musicSource, setMusicSource] = useState<'file' | 'url'>('file');
  const [musicJudul, setMusicJudul] = useState('');
  const [musicArtis, setMusicArtis] = useState('');
  const [musicUrl, setMusicUrl] = useState('');
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [musicAsDefault, setMusicAsDefault] = useState(false);
  const [musicBusy, setMusicBusy] = useState(false);

  const [playlistState, setPlaylistState] = useState<PlaylistState>(DEFAULT_PLAYLIST_STATE);
  const [playlistDirty, setPlaylistDirty] = useState(false);
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editJudul, setEditJudul] = useState('');
  const [editArtis, setEditArtis] = useState('');
  const [remoteUrlInput, setRemoteUrlInput] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);

  // Sinkronisasi Cloud Firebase (Browser -> Aplikasi Android)
  const [cloudUser, setCloudUser] = useState<User | null>(() => auth.currentUser);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Preview audio langsung di Halaman Admin
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [previewStatus, setPreviewStatus] = useState<string | null>(null);

  const bundledTracks = useMemo(() => loadBundledMusicTracks(), []);
  const managedPlaylist = useMemo(
    () => buildManagedPlaylist(bundledTracks, tracks, playlistState),
    [bundledTracks, tracks, playlistState]
  );

  // Form Ganti Password Lokal
  const [newGatePw, setNewGatePw] = useState('');
  const [newAdminPw, setNewAdminPw] = useState('');
  const [pwCustomGate, setPwCustomGate] = useState(() => hasCustomGatePassword());
  const [pwCustomAdmin, setPwCustomAdmin] = useState(() => hasCustomAdminPassword());

  const localAiSettings = loadAISettings();

  const stopPreview = useCallback(() => {
    const audio = previewAudioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    setPreviewTrackId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (tab !== 'musik') stopPreview();
  }, [tab, stopPreview]);

  const fetchCustomMedia = useCallback(async () => {
    try {
      const data = await loadLocalMedia();
      setPhotos(data.photos);
      setTracks(data.tracks);
      setPlaylistState(data.playlistState);
      setRemoteUrlInput(data.playlistState.remotePlaylistUrl || '');
      setPlaylistDirty(false);
    } catch {
      // Abaikan jika penyimpanan belum siap
    }
  }, []);

  useEffect(() => {
    void fetchCustomMedia();
  }, [fetchCustomMedia]);

  useEffect(() => {
    void consumeCloudRedirectResult()
      .then((user) => {
        if (user) {
          setCloudUser(user);
          setFeedback({
            type: 'ok',
            text: `Akun Cloud Admin (${user.email}) terhubung.`,
          });
        }
      })
      .catch((err) => {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Login Google Admin gagal.',
        });
      });

    const unsubAuth = onAuthStateChanged(auth, (u) => setCloudUser(u));
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsubAuth();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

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
      let originalFileName: string | undefined;
      let sizeBytes: number | undefined;
      let sourceType: MusicTrack['sourceType'] = 'online-url';

      if (musicSource === 'file') {
        if (!musicFile) throw new Error('Pilih file audio (MP3/M4A/WAV/OGG) terlebih dahulu.');
        if (musicFile.size <= 0) throw new Error('File audio kosong (0 byte).');
        if (musicFile.size > 12 * 1024 * 1024) {
          throw new Error('Ukuran file audio maksimal 12 MB.');
        }
        file = await readFileAsDataUrl(musicFile);
        originalFileName = musicFile.name;
        sizeBytes = musicFile.size;
        sourceType = 'device-upload';
      } else {
        if (!isSafeMediaUrl(musicUrl)) {
          throw new Error('Masukkan URL audio http:// atau https:// yang valid.');
        }
        file = musicUrl.trim();
        sourceType = file.startsWith('/music/') ? 'apk-local' : 'online-url';
      }

      const trackId = `local-track-${Date.now()}`;
      const track: MusicTrack = {
        id: trackId,
        judul: musicJudul.trim().slice(0, 80),
        artis: musicArtis.trim().slice(0, 60) || 'Musik Semesta Amalia',
        file,
        sourceType,
        enabled: true,
        originalFileName,
        sizeBytes,
      };
      await saveLocalTrack(track);

      const currentOrder = managedPlaylist.allTracks.map((t) => t.id);
      const nextState: PlaylistState = {
        ...playlistState,
        order: [...currentOrder.filter((id) => id !== trackId), trackId],
        deletedIds: playlistState.deletedIds.filter((id) => id !== trackId),
        defaultTrackId: musicAsDefault ? trackId : playlistState.defaultTrackId,
      };
      await savePlaylistState(nextState);

      setMusicJudul('');
      setMusicArtis('');
      setMusicUrl('');
      setMusicFile(null);
      setMusicAsDefault(false);

      let cloudNote = '';
      let feedbackType: 'ok' | 'err' = 'ok';
      if (!isOnline) {
        feedbackType = 'err';
        cloudNote =
          ' — tersimpan di perangkat ini saja (sedang offline). Hubungkan internet lalu kirim ke Cloud agar masuk ke APK.';
      } else if (!isAuthorizedCloudAdmin(auth.currentUser)) {
        feedbackType = 'err';
        cloudNote =
          ' — BARU tersimpan di browser ini dan BELUM terkirim ke APK! Ketuk "Hubungkan Google Admin" di kotak Sinkronisasi Cloud di atas.';
      } else if (sizeBytes && sizeBytes > MAX_CLOUD_AUDIO_BYTES) {
        feedbackType = 'err';
        cloudNote = ' — tersimpan di perangkat ini saja; ukuran > 8 MB tidak dikirim ke Cloud.';
      } else {
        try {
          await pushTrackToCloud(track);
          await pushPlaylistConfigToCloud(nextState);
          cloudNote = ' & otomatis tersinkron ke Cloud (ikut masuk ke APK saat online).';
        } catch (cloudErr) {
          feedbackType = 'err';
          cloudNote = ` — tersimpan di perangkat saja; gagal kirim ke Cloud: ${
            cloudErr instanceof Error ? cloudErr.message : 'kesalahan jaringan'
          }.`;
        }
      }

      setFeedback({
        type: feedbackType,
        text: `Lagu "${track.judul}" tersimpan${cloudNote}`,
      });
      await fetchCustomMedia();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan lagu.' });
    } finally {
      setMusicBusy(false);
    }
  };

  const handleDeleteMusic = async (track: MusicTrack) => {
    setFeedback(null);
    if (previewTrackId === track.id) stopPreview();
    try {
      await deleteLocalTrack(track.id);
      const nextOrder = managedPlaylist.allTracks
        .map((t) => t.id)
        .filter((id) => id !== track.id);
      const nextDeleted = playlistState.deletedIds.includes(track.id)
        ? playlistState.deletedIds
        : [...playlistState.deletedIds, track.id];
      const nextOverrides = { ...playlistState.overrides };
      delete nextOverrides[track.id];

      const nextState: PlaylistState = {
        ...playlistState,
        order: nextOrder,
        deletedIds: nextDeleted,
        overrides: nextOverrides,
        defaultTrackId: playlistState.defaultTrackId === track.id ? null : playlistState.defaultTrackId,
      };
      await savePlaylistState(nextState);

      if (isAuthorizedCloudAdmin(auth.currentUser) && isOnline) {
        try {
          await deleteTrackInCloud(track.id);
          await pushPlaylistConfigToCloud(nextState);
        } catch {
          // Abaikan error cloud saat menghapus agar penghapusan lokal tetap jalan
        }
      }

      setFeedback({
        type: 'ok',
        text: `Lagu "${track.judul}" dihapus permanen dan tidak akan muncul kembali saat aplikasi dibuka ulang.`,
      });
      await fetchCustomMedia();
      onMediaUpdated();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menghapus lagu.' });
    }
  };

  const handleMoveTrack = (idx: number, dir: -1 | 1) => {
    const ids = managedPlaylist.allTracks.map((t) => t.id);
    const target = idx + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    setPlaylistState((prev) => ({ ...prev, order: ids }));
    setPlaylistDirty(true);
  };

  const handleToggleTrackEnabled = (track: MusicTrack) => {
    const nextEnabled = track.enabled === false;
    setPlaylistState((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [track.id]: {
          ...prev.overrides[track.id],
          enabled: nextEnabled,
        },
      },
      defaultTrackId:
        !nextEnabled && prev.defaultTrackId === track.id ? null : prev.defaultTrackId,
    }));
    setPlaylistDirty(true);
  };

  const handleSetDefaultTrack = (track: MusicTrack) => {
    setPlaylistState((prev) => ({
      ...prev,
      defaultTrackId: track.id,
      overrides: {
        ...prev.overrides,
        [track.id]: {
          ...prev.overrides[track.id],
          enabled: true,
        },
      },
    }));
    setPlaylistDirty(true);
  };

  const handleStartEditTrack = (track: MusicTrack) => {
    setEditingTrackId(track.id);
    setEditJudul(track.judul);
    setEditArtis(track.artis || '');
  };

  const handleApplyEditTrack = (trackId: string) => {
    const cleanTitle = editJudul.trim().slice(0, 80);
    if (!cleanTitle) {
      setFeedback({ type: 'err', text: 'Judul lagu tidak boleh kosong.' });
      return;
    }
    const cleanArtist = editArtis.trim().slice(0, 60) || 'Musik Semesta Amalia';
    setPlaylistState((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [trackId]: {
          ...prev.overrides[trackId],
          judul: cleanTitle,
          artis: cleanArtist,
        },
      },
    }));
    setEditingTrackId(null);
    setPlaylistDirty(true);
  };

  const handleSavePlaylistChanges = async () => {
    setFeedback(null);
    setSavingPlaylist(true);
    try {
      const normalizedOrder = managedPlaylist.allTracks.map((t) => t.id);
      const saved = await savePlaylistState({
        ...playlistState,
        order: normalizedOrder,
        remotePlaylistUrl: remoteUrlInput.trim(),
      });
      setPlaylistState(saved);
      setPlaylistDirty(false);

      let cloudSyncedMsg = '';
      if (isAuthorizedCloudAdmin(auth.currentUser) && isOnline) {
        try {
          for (const t of managedPlaylist.allTracks) {
            await pushTrackMetadataUpdateToCloud(t);
          }
          await pushPlaylistConfigToCloud({ ...saved, order: normalizedOrder });
          cloudSyncedMsg = ' & disinkronkan ke Cloud.';
        } catch {
          cloudSyncedMsg = ' (perubahan lokal tersimpan; sinkronisasi Cloud gagal).';
        }
      }

      onMediaUpdated();
      setFeedback({
        type: 'ok',
        text: `Perubahan playlist (urutan, judul, status aktif, dan default) tersimpan permanen${cloudSyncedMsg}`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan perubahan playlist.',
      });
    } finally {
      setSavingPlaylist(false);
    }
  };

  const handleConnectCloudAdmin = async () => {
    setFeedback(null);
    setCloudBusy(true);
    try {
      const user = await signInCloudAdmin();
      setCloudUser(user);
      const localCount = managedPlaylist.allTracks.length;
      if (localCount > 0 && isOnline) {
        const pushed = await pushAllLocalTracksToCloud(managedPlaylist.allTracks, {
          ...playlistState,
          order: managedPlaylist.allTracks.map((t) => t.id),
        });
        await pullCloudMusicToLocal();
        await fetchCustomMedia();
        onMediaUpdated();
        setFeedback({
          type: 'ok',
          text: `Akun Cloud Admin (${user.email}) terhubung & ${pushed} lagu langsung terkirim ke Cloud! APK akan mengambilnya otomatis saat online.`,
        });
      } else {
        const summary = await pullCloudMusicToLocal();
        await fetchCustomMedia();
        onMediaUpdated();
        setFeedback({
          type: 'ok',
          text: summary.syncedTracks > 0
            ? `Akun Cloud Admin (${user.email}) terhubung & ${summary.syncedTracks} lagu dimuat dari Cloud.`
            : `Akun Cloud Admin (${user.email}) terhubung. Setiap lagu yang ditambahkan sekarang otomatis terkirim ke Cloud & APK.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghubungkan akun Google Admin.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDisconnectCloudAdmin = async () => {
    setFeedback(null);
    await signOutCloudAdmin();
    setCloudUser(null);
    setFeedback({ type: 'ok', text: 'Akun Google Admin Cloud diputuskan dari sesi ini.' });
  };

  const handlePushAllToCloud = async () => {
    setFeedback(null);
    setCloudBusy(true);
    try {
      const count = await pushAllLocalTracksToCloud(managedPlaylist.allTracks, {
        ...playlistState,
        order: managedPlaylist.allTracks.map((t) => t.id),
      });
      await fetchCustomMedia();
      onMediaUpdated();
      setFeedback({
        type: 'ok',
        text: `${count} lagu beserta urutan playlist berhasil dikirim ke Cloud! Aplikasi Android (APK) akan mengunduhnya otomatis saat online.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengirim playlist ke Cloud.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handlePullFromCloud = async () => {
    setFeedback(null);
    setCloudBusy(true);
    try {
      const summary = await pullCloudMusicToLocal();
      await fetchCustomMedia();
      onMediaUpdated();
      setFeedback({
        type: 'ok',
        text: summary.changed
          ? `Sinkronisasi selesai: ${summary.syncedTracks} lagu diperbarui, ${summary.removedTracks} dihapus.`
          : 'Playlist perangkat sudah sama dengan versi Cloud terbaru.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengambil lagu dari Cloud.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleTogglePreview = async (track: MusicTrack) => {
    setPreviewStatus(null);
    if (previewTrackId === track.id) {
      stopPreview();
      return;
    }
    let audio = previewAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'auto';
      audio.onended = () => setPreviewTrackId(null);
      audio.onerror = () => {
        setPreviewTrackId(null);
        setPreviewStatus(`Preview "${track.judul}" gagal diputar.`);
      };
      previewAudioRef.current = audio;
    }
    audio.pause();
    audio.onended = () => setPreviewTrackId(null);
    audio.src = track.file;
    audio.load();
    setPreviewTrackId(track.id);
    try {
      await audio.play();
      setPreviewStatus(`Memutar preview: ${track.judul}`);
    } catch {
      if (track.file.startsWith('./music/') || track.file.startsWith('/music/')) {
        try {
          const res = await fetch(track.file);
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size > 0) {
              const objUrl = URL.createObjectURL(blob);
              audio.onended = () => {
                URL.revokeObjectURL(objUrl);
                setPreviewTrackId(null);
              };
              audio.src = objUrl;
              audio.load();
              await audio.play();
              setPreviewStatus(`Memutar preview: ${track.judul}`);
              return;
            }
          }
        } catch {
          // Lanjut tampilkan pesan gagal preview
        }
      }
      setPreviewTrackId(null);
      setPreviewStatus(`Preview "${track.judul}" gagal dimuat dari sumbernya.`);
    }
  };

  const handleDownloadUploadedTrack = (track: MusicTrack) => {
    if (!track.file.startsWith('data:')) return;
    const link = document.createElement('a');
    link.href = track.file;
    const mime = track.file.match(/^data:audio\/([^;]+)/i)?.[1]?.toLowerCase() || '';
    const fallbackExt = mime.includes('mp4') || mime.includes('m4a')
      ? 'm4a'
      : mime.includes('wav')
      ? 'wav'
      : mime.includes('ogg')
      ? 'ogg'
      : mime.includes('aac')
      ? 'aac'
      : 'mp3';
    const rawName = track.originalFileName || `${track.judul.replace(/[^a-z0-9-_]+/gi, '_')}.${fallbackExt}`;
    link.download = rawName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleSyncRemotePlaylist = async () => {
    setFeedback(null);
    if (!remoteUrlInput.trim()) {
      setFeedback({ type: 'err', text: 'Masukkan URL JSON playlist online terlebih dahulu.' });
      return;
    }
    setSyncBusy(true);
    try {
      const synced = await syncRemotePlaylistTracks(remoteUrlInput.trim());
      const nextState = await savePlaylistState({
        ...playlistState,
        remotePlaylistUrl: remoteUrlInput.trim(),
      });
      setPlaylistState(nextState);
      await fetchCustomMedia();
      onMediaUpdated();
      setFeedback({
        type: 'ok',
        text: `Berhasil menyinkronkan ${synced.length} lagu online ke aplikasi.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan playlist online.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleExportPlaylistJson = () => {
    const exportPayload = {
      tracks: managedPlaylist.allTracks
        .filter((t) => !t.file.startsWith('data:'))
        .map((t) => ({
          id: t.id,
          judul: t.judul,
          artis: t.artis,
          file: t.file,
          enabled: t.enabled !== false,
        })),
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'playlist-semesta-amalia.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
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
              {/* Sinkronisasi Cloud Browser <-> APK Android */}
              <div className="surface-panel rounded-2xl p-4 sm:p-5 space-y-3 border border-white/15">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isOnline ? (
                      <Cloud className="w-4 h-4 text-emerald-300" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-amber-300" />
                    )}
                    <h3 className="text-sm font-semibold">
                      Sinkronisasi Cloud (Browser → Aplikasi APK)
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      isOnline
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {isOnline ? 'Online · Wi-Fi/Data Aktif' : 'Offline · Memakai Cache Lokal'}
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  Lagu yang dikirim ke Cloud dari browser akan otomatis terunduh ke aplikasi Android (APK) saat Wi-Fi atau data aktif, lalu tetap bisa diputar secara offline di HP.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {isAuthorizedCloudAdmin(cloudUser) ? (
                    <>
                      <button
                        type="button"
                        disabled={cloudBusy || !isOnline}
                        onClick={() => void handlePushAllToCloud()}
                        className="min-h-[38px] px-3.5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {cloudBusy ? 'Mengirim...' : 'Kirim Semua Lagu Browser ke Cloud'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={cloudBusy || !isOnline}
                        onClick={() => void handlePullFromCloud()}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                        <span>Ambil dari Cloud</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDisconnectCloudAdmin()}
                        className="min-h-[38px] px-3 rounded-xl bg-white/8 hover:bg-white/14 text-[11px] flex items-center gap-1 cursor-pointer ml-auto"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Putuskan ({cloudUser?.email})</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={cloudBusy || !isOnline}
                        onClick={() => void handleConnectCloudAdmin()}
                        className="min-h-[38px] px-3.5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>
                          {cloudBusy ? 'Menghubungkan...' : `Hubungkan Google Admin (${ADMIN_CLOUD_EMAIL})`}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={cloudBusy || !isOnline}
                        onClick={() => void handlePullFromCloud()}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                        <span>Ambil Lagu dari Cloud</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Tambah Musik / Upload MP3 */}
              <form onSubmit={handleAddMusic} className="surface-panel rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-semibold">Tambah Musik</h3>
                  <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10" style={{ color: 'var(--theme-text-muted)' }}>
                    Permanen di perangkat
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMusicSource('file')}
                    className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      musicSource === 'file' ? 'btn-accent' : 'bg-white/10'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload MP3 (≤ 12 MB)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMusicSource('url')}
                    className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                      musicSource === 'url' ? 'btn-accent' : 'bg-white/10'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>URL Online</span>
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
                      placeholder="Contoh: Lagu Pilihan Kita"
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
                      placeholder="Contoh: Nama Penyanyi"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>
                </div>

                {musicSource === 'file' ? (
                  <div key="music-source-file" className="space-y-1.5">
                    <label className="block text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                      File Audio (MP3, M4A, WAV, OGG, WebM · maksimal 12 MB)
                    </label>
                    <input
                      key="music-file-input"
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/webm"
                      onChange={(e) => setMusicFile(e.target.files?.[0] || null)}
                      className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-white/15 file:text-white file:cursor-pointer"
                    />
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                      File disimpan permanen di perangkat ini dan otomatis dikirim ke Cloud (≤ 8 MB) saat akun Google Admin terhubung agar langsung terbawa ke APK saat online. Untuk dibundel langsung di file APK, salin MP3 ke folder <span className="font-mono">public/music/</span> di GitHub.
                    </p>
                  </div>
                ) : (
                  <div key="music-source-url" className="space-y-1.5">
                    <label className="block text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                      URL Streaming Audio (https://... .mp3)
                    </label>
                    <input
                      key="music-url-input"
                      type="url"
                      value={musicUrl}
                      onChange={(e) => setMusicUrl(e.target.value)}
                      placeholder="https://example.com/lagu.mp3"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                    />
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                      Musik online bisa diputar di aplikasi APK yang sudah terpasang tanpa perlu rebuild APK.
                    </p>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={musicAsDefault}
                    onChange={(e) => setMusicAsDefault(e.target.checked)}
                    className="accent-[var(--theme-accent)] w-4 h-4 rounded"
                  />
                  <span>Jadikan lagu default saat musik mulai diputar</span>
                </label>

                <button
                  type="submit"
                  disabled={musicBusy}
                  className="min-h-[44px] px-5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{musicBusy ? 'Menyimpan...' : 'Tambah ke Playlist'}</span>
                </button>
              </form>

              {/* Kelola Playlist, Urutan, Aktif/Nonaktif, Default, Edit & Preview */}
              <div className="surface-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold">
                      Kelola Playlist ({managedPlaylist.allTracks.length} lagu · {managedPlaylist.playableTracks.length} aktif)
                    </h4>
                    <p className="text-[11px]" style={{ color: 'var(--theme-text-muted)' }}>
                      Atur urutan, edit nama, aktif/nonaktif, jadikan default, preview, atau hapus permanen.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={savingPlaylist}
                    onClick={() => void handleSavePlaylistChanges()}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                      playlistDirty ? 'btn-accent shadow-lg' : 'bg-white/12 hover:bg-white/18'
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {savingPlaylist
                        ? 'Menyimpan...'
                        : playlistDirty
                        ? 'Simpan Perubahan Playlist *'
                        : 'Simpan Perubahan Playlist'}
                    </span>
                  </button>
                </div>

                {previewStatus && (
                  <div className="rounded-xl px-3.5 py-2 text-xs bg-white/10 border border-white/15 flex items-center justify-between gap-2">
                    <span className="truncate">{previewStatus}</span>
                    {previewTrackId && (
                      <button
                        type="button"
                        onClick={stopPreview}
                        className="text-[11px] underline shrink-0 cursor-pointer"
                      >
                        Hentikan
                      </button>
                    )}
                  </div>
                )}

                {managedPlaylist.allTracks.length === 0 ? (
                  <div className="rounded-xl bg-black/25 border border-white/10 p-4 text-xs leading-relaxed space-y-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                    <p className="font-medium text-white/90">Belum ada musik di playlist saat ini.</p>
                    <p>
                      Jika kamu menambahkan lagu dari formulir di atas, lagu langsung tersimpan di perangkat ini. Untuk musik lokal yang ikut dibundel ke semua APK, taruh file MP3 ke folder <span className="font-mono">public/music/</span> di GitHub sebelum build APK.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {managedPlaylist.allTracks.map((t, idx) => {
                      const info = describeTrackLocation(t);
                      const isActive = t.enabled !== false;
                      const isDefault = Boolean(t.isDefault);
                      const isPreviewing = previewTrackId === t.id;
                      const isEditing = editingTrackId === t.id;

                      return (
                        <div
                          key={t.id}
                          className={`rounded-xl p-3 bg-black/30 border transition-colors space-y-2.5 ${
                            isActive ? 'border-white/12' : 'border-white/8 opacity-75'
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={editJudul}
                                  onChange={(e) => setEditJudul(e.target.value)}
                                  placeholder="Judul lagu"
                                  className="w-full min-h-[38px] px-3 rounded-lg bg-black/45 border border-white/20 text-xs outline-none focus:border-[var(--theme-accent)]"
                                />
                                <input
                                  type="text"
                                  value={editArtis}
                                  onChange={(e) => setEditArtis(e.target.value)}
                                  placeholder="Nama artis"
                                  className="w-full min-h-[38px] px-3 rounded-lg bg-black/45 border border-white/20 text-xs outline-none focus:border-[var(--theme-accent)]"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleApplyEditTrack(t.id)}
                                  className="min-h-[34px] px-3 rounded-lg btn-accent text-xs font-medium flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Terapkan</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTrackId(null)}
                                  className="min-h-[34px] px-3 rounded-lg bg-white/10 text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Batal</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-mono opacity-70">#{idx + 1}</span>
                                  <p className="text-sm font-semibold truncate">{t.judul}</p>
                                  {isDefault && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/20 text-amber-200 border border-amber-300/30">
                                      Default
                                    </span>
                                  )}
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                      isActive
                                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                                        : 'bg-zinc-500/25 text-zinc-300 border border-zinc-400/25'
                                    }`}
                                  >
                                    {isActive ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/10 text-white/80">
                                    {info.badge}
                                  </span>
                                </div>

                                <p className="text-[11px] truncate" style={{ color: 'var(--theme-text-muted)' }}>
                                  {t.artis || 'Musik Semesta Amalia'}
                                </p>
                                <p className="text-[10px] font-mono truncate opacity-75">
                                  Lokasi: {info.location}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Tombol Aksi Lengkap */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/8">
                            <button
                              type="button"
                              onClick={() => void handleTogglePreview(t)}
                              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                                isPreviewing ? 'btn-accent' : 'bg-white/10 hover:bg-white/16'
                              }`}
                              aria-label={isPreviewing ? `Hentikan preview ${t.judul}` : `Putar preview ${t.judul}`}
                            >
                              {isPreviewing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                              <span>{isPreviewing ? 'Jeda Preview' : 'Preview'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleStartEditTrack(t)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] flex items-center gap-1 cursor-pointer"
                              aria-label={`Edit ${t.judul}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleTrackEnabled(t)}
                              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer ${
                                isActive ? 'bg-white/10 hover:bg-white/16' : 'bg-amber-500/20 text-amber-200'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSetDefaultTrack(t)}
                              disabled={isDefault}
                              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                                isDefault ? 'bg-amber-400/25 text-amber-100' : 'bg-white/10 hover:bg-white/16'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" />
                              <span>{isDefault ? 'Default' : 'Set Default'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveTrack(idx, -1)}
                              className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/16 flex items-center justify-center cursor-pointer disabled:opacity-35"
                              aria-label={`Naikkan urutan ${t.judul}`}
                              title="Naikkan urutan"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={idx === managedPlaylist.allTracks.length - 1}
                              onClick={() => handleMoveTrack(idx, 1)}
                              className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/16 flex items-center justify-center cursor-pointer disabled:opacity-35"
                              aria-label={`Turunkan urutan ${t.judul}`}
                              title="Turunkan urutan"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>

                            {t.file.startsWith('data:') && (
                              <button
                                type="button"
                                onClick={() => handleDownloadUploadedTrack(t)}
                                className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] flex items-center gap-1 cursor-pointer"
                                title="Unduh MP3 untuk disalin ke public/music/ di GitHub"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Unduh MP3</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleDeleteMusic(t)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[11px] flex items-center gap-1 cursor-pointer ml-auto"
                              aria-label={`Hapus ${t.judul}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Playlist Online Sync (Gratis, tanpa rebuild APK) */}
              <div className="surface-panel rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                    <h4 className="text-sm font-semibold">Sinkronisasi Playlist Online (Tanpa Rebuild APK)</h4>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportPlaylistJson}
                    className="min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Ekspor JSON</span>
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  Tempel URL file JSON playlist gratis (mis. GitHub Raw atau Gist) agar aplikasi APK yang sudah terpasang bisa mengambil lagu URL terbaru tanpa build ulang.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={remoteUrlInput}
                    onChange={(e) => {
                      setRemoteUrlInput(e.target.value);
                      setPlaylistDirty(true);
                    }}
                    placeholder="https://raw.githubusercontent.com/.../playlist.json"
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-xs outline-none focus:border-[var(--theme-accent)]"
                  />
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={() => void handleSyncRemotePlaylist()}
                    className="min-h-[42px] px-4 rounded-xl btn-accent text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                    <span>{syncBusy ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
                  </button>
                </div>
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
