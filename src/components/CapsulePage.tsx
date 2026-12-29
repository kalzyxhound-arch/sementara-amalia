import { useEffect, useRef, useState } from 'react';
import { Lock, Mic, Play, Square, Trash2, Upload } from 'lucide-react';
import { MOOD_LIST } from '@/config.js';
import { PageHeader } from './PageHeader';

interface CapsuleItem {
  id: string;
  judul: string;
  pesan: string;
  unlockDate: string;
  createdAt: string;
}

interface VoiceNoteItem {
  id: string;
  nama: string;
  dataUrl: string;
  createdAt: string;
}

interface MoodEntry {
  id: string;
  moodId: string;
  label: string;
  catatan: string;
  createdAt: string;
}

const CAPSULE_KEY = 'semesta_amalia_capsules_v1';
const VOICE_KEY = 'semesta_amalia_voice_notes_v1';
const MOOD_KEY = 'semesta_amalia_mood_logs_v1';

interface CapsulePageProps {
  onBack: () => void;
}

export function CapsulePage({ onBack }: CapsulePageProps) {
  const [tab, setTab] = useState<'kapsul' | 'voice' | 'mood'>('kapsul');

  // Kapsul Waktu state
  const [capsules, setCapsules] = useState<CapsuleItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CAPSULE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [cTitle, setCTitle] = useState('');
  const [cMsg, setCMsg] = useState('');
  const [cDate, setCDate] = useState('2027-01-01');

  // Voice Note state
  const [voices, setVoices] = useState<VoiceNoteItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(VOICE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [recording, setRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Stiker Mood state
  const [moods, setMoods] = useState<MoodEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(MOOD_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [selectedMood, setSelectedMood] = useState<string>(MOOD_LIST[0].id);
  const [moodNote, setMoodNote] = useState('');
  const [moodReply, setMoodReply] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CAPSULE_KEY, JSON.stringify(capsules));
    } catch {
      // ignore quota
    }
  }, [capsules]);

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_KEY, JSON.stringify(voices));
    } catch {
      setVoiceStatus('Penyimpanan browser penuh. Hapus rekaman lama untuk menyimpan yang baru.');
    }
  }, [voices]);

  useEffect(() => {
    try {
      localStorage.setItem(MOOD_KEY, JSON.stringify(moods));
    } catch {
      // ignore quota
    }
  }, [moods]);

  const addCapsule = () => {
    if (!cMsg.trim()) return;
    const item: CapsuleItem = {
      id: `${Date.now()}`,
      judul: cTitle.trim() || 'Pesan untuk nanti',
      pesan: cMsg.trim(),
      unlockDate: cDate || '2027-01-01',
      createdAt: new Date().toLocaleDateString('id-ID'),
    };
    setCapsules((prev) => [item, ...prev]);
    setCTitle('');
    setCMsg('');
  };

  const toggleRecording = async () => {
    if (recording) {
      mediaRecRef.current?.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceStatus('Perangkat ini belum mendukung rekam mikrofon langsung. Kamu bisa unggah file audio.');
      return;
    }

    try {
      setVoiceStatus('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          setVoices((prev) => [
            {
              id: `${Date.now()}`,
              nama: `Voice note ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`,
              dataUrl,
              createdAt: new Date().toLocaleDateString('id-ID'),
            },
            ...prev,
          ]);
          setVoiceStatus('Voice note tersimpan di browser ini.');
        };
        reader.readAsDataURL(blob);
      };

      mediaRecRef.current = rec;
      rec.start();
      setRecording(true);
      setVoiceStatus('Sedang merekam... tekan berhenti jika sudah selesai.');
    } catch {
      setVoiceStatus('Izin mikrofon belum diberikan. Kamu tetap bisa mengunggah file MP3/M4A.');
    }
  };

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    if (file.size > 2_500_000) {
      setVoiceStatus('Pilih file audio maksimal 2,5 MB agar muat di penyimpanan browser.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setVoices((prev) => [
        {
          id: `${Date.now()}`,
          nama: file.name,
          dataUrl,
          createdAt: new Date().toLocaleDateString('id-ID'),
        },
        ...prev,
      ]);
      setVoiceStatus('File audio berhasil ditambahkan.');
    };
    reader.readAsDataURL(file);
  };

  const saveMood = () => {
    const found = MOOD_LIST.find((m) => m.id === selectedMood) || MOOD_LIST[0];
    setMoods((prev) => [
      {
        id: `${Date.now()}`,
        moodId: found.id,
        label: found.label,
        catatan: moodNote.trim(),
        createdAt: new Date().toLocaleString('id-ID', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
      ...prev,
    ]);
    setMoodReply(found.respon);
    setMoodNote('');
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Kapsul, Suara & Mood"
        subtitle="Disimpan pribadi di perangkat ini"
        onBack={onBack}
      />

      {/* Segmented Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl surface-panel mb-6">
        {(
          [
            { id: 'kapsul', label: 'Kapsul Waktu' },
            { id: 'voice', label: 'Voice Note' },
            { id: 'mood', label: 'Stiker Mood' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap px-2 ${
              tab === item.id ? 'btn-accent font-semibold' : 'text-white/70 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: KAPSUL WAKTU */}
      {tab === 'kapsul' && (
        <div className="space-y-5">
          <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold">Simpan pesan untuk nanti</h3>
            <input
              type="text"
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder="Judul singkat kapsul"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/25 border border-white/15 text-sm outline-none focus:border-white/40"
            />
            <textarea
              rows={3}
              value={cMsg}
              onChange={(e) => setCMsg(e.target.value)}
              placeholder="Tulis sesuatu yang ingin dibaca lagi di masa depan..."
              className="w-full p-3.5 rounded-xl bg-black/25 border border-white/15 text-sm outline-none focus:border-white/40 resize-none"
            />
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                  Tanggal boleh dibuka
                </label>
                <input
                  type="date"
                  value={cDate}
                  onChange={(e) => setCDate(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl bg-black/25 border border-white/15 text-sm outline-none"
                />
              </div>
              <button
                type="button"
                onClick={addCapsule}
                className="min-h-[46px] px-6 rounded-xl btn-accent text-sm font-semibold cursor-pointer"
              >
                Segel Kapsul
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {capsules.length === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: 'var(--theme-text-muted)' }}>
                Belum ada kapsul waktu tersimpan.
              </p>
            ) : (
              capsules.map((cap) => {
                const locked = cap.unlockDate > todayIso;
                return (
                  <div key={cap.id} className="surface-panel rounded-2xl p-5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs mb-1 tabular-nums" style={{ color: 'var(--theme-accent)' }}>
                        Dibuat {cap.createdAt} · Buka pada {cap.unlockDate}
                      </p>
                      <h4 className="font-display text-xl font-semibold mb-1.5">{cap.judul}</h4>
                      {locked ? (
                        <p className="text-sm flex items-center gap-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Masih tersegel sampai {cap.unlockDate}</span>
                        </p>
                      ) : (
                        <p className="text-sm leading-relaxed whitespace-pre-line">{cap.pesan}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCapsules((prev) => prev.filter((c) => c.id !== cap.id))}
                      className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-white/10 shrink-0 cursor-pointer"
                      aria-label="Hapus kapsul"
                    >
                      <Trash2 className="w-4 h-4 opacity-70" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VOICE NOTE */}
      {tab === 'voice' && (
        <div className="space-y-5">
          <div className="surface-panel rounded-2xl p-6 text-center space-y-4">
            <h3 className="font-display text-2xl font-semibold">Rekam atau unggah suara</h3>
            <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--theme-text-muted)' }}>
              Simpan pesan suara singkat langsung di perangkat ini, atau unggah file audio kecil (maks 2,5 MB).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={toggleRecording}
                className={`min-h-[48px] px-6 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                  recording ? 'bg-rose-500 text-white shadow-[0_0_24px_rgba(244,63,94,0.65)] animate-pulse' : 'btn-accent'
                }`}
              >
                {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{recording ? 'Berhenti Rekam' : 'Mulai Rekam'}</span>
              </button>

              <label className="min-h-[48px] px-5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Unggah Audio</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            {voiceStatus && (
              <p className="text-xs" style={{ color: 'var(--theme-accent)' }}>
                {voiceStatus}
              </p>
            )}
          </div>

          <div className="space-y-3">
            {voices.length === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: 'var(--theme-text-muted)' }}>
                Belum ada rekaman suara tersimpan.
              </p>
            ) : (
              voices.map((vn) => (
                <div key={vn.id} className="surface-panel rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2">
                      <Play className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                      <span className="text-sm font-medium truncate">{vn.nama}</span>
                      <span className="text-xs shrink-0" style={{ color: 'var(--theme-text-muted)' }}>
                        · {vn.createdAt}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVoices((prev) => prev.filter((x) => x.id !== vn.id))}
                      className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-white/10 cursor-pointer"
                      aria-label="Hapus voice note"
                    >
                      <Trash2 className="w-4 h-4 opacity-70" />
                    </button>
                  </div>
                  <audio controls src={vn.dataUrl} className="w-full h-10" />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: STIKER MOOD */}
      {tab === 'mood' && (
        <div className="space-y-5">
          <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold">Bagaimana perasaanmu hari ini?</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {MOOD_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMood(m.id)}
                  className={`min-h-[48px] px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer border ${
                    selectedMood === m.id
                      ? 'btn-accent border-transparent font-semibold'
                      : 'bg-black/25 border-white/12 hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={moodNote}
              onChange={(e) => setMoodNote(e.target.value)}
              placeholder="Catatan singkat opsional (satu baris saja juga boleh)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/25 border border-white/15 text-sm outline-none focus:border-white/40"
            />
            <button
              type="button"
              onClick={saveMood}
              className="min-h-[46px] px-6 rounded-xl btn-accent text-sm font-semibold cursor-pointer"
            >
              Simpan Mood
            </button>
            {moodReply && (
              <p className="text-sm leading-relaxed pt-2" style={{ color: 'var(--theme-accent)' }}>
                {moodReply}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {moods.map((entry) => (
              <div key={entry.id} className="surface-panel rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {entry.label}{' '}
                    <span className="text-xs font-normal" style={{ color: 'var(--theme-text-muted)' }}>
                      · {entry.createdAt}
                    </span>
                  </p>
                  {entry.catatan && (
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--theme-text-muted)' }}>
                      {entry.catatan}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMoods((prev) => prev.filter((x) => x.id !== entry.id))}
                  className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center hover:bg-white/10 shrink-0 cursor-pointer"
                  aria-label="Hapus catatan mood"
                >
                  <Trash2 className="w-4 h-4 opacity-60" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
