import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  PlugZap,
  Save,
  Send,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
import {
  AI_PROVIDER_PRESETS,
  callDirectAI,
  clearAISettings,
  getPreset,
  isNativeCapacitorApp,
  loadAISettings,
  saveAISettings,
  testDirectAIConnection,
  type AIProviderId,
  type AISettings,
} from '../lib/directAi';
import { PageHeader } from './PageHeader';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface BintangChatPageProps {
  token: string;
  onBack: () => void;
}

const CHAT_HISTORY_KEY = 'semesta_amalia_bintang_chat_v1';

const INITIAL_MESSAGE: ChatMessage = {
  role: 'assistant',
  text: 'Halo, Amalia. Aku Bintang, asisten AI di dalam Semesta Amalia. Aku bukan pengirim website ini dan tidak berpura-pura jadi dia, tapi aku siap menemani kamu ngobrol ringan atau menjelajahi isi halaman di sini.',
};

const STARTERS = [
  'Kamu siapa sebenarnya?',
  'Aku lagi agak capek hari ini',
  'Rangkum isi buku Tentang Amalia dong',
];

export function BintangChatPage({ token, onBack }: BintangChatPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_HISTORY_KEY) || '[]');
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {
      // ignore storage errors
    }
    return [INITIAL_MESSAGE];
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  // Pengaturan AI lokal perangkat (BYOK untuk APK / mandiri)
  const [savedSettings, setSavedSettings] = useState<AISettings | null>(() => loadAISettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [provider, setProvider] = useState<AIProviderId>(
    () => savedSettings?.provider || 'gemini'
  );
  const [apiKey, setApiKey] = useState(() => savedSettings?.apiKey || '');
  const [model, setModel] = useState(
    () => savedSettings?.model || getPreset('gemini').defaultModel
  );
  const [baseUrl, setBaseUrl] = useState(() => savedSettings?.baseUrl || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore quota errors
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const handleSelectProvider = (next: AIProviderId) => {
    setProvider(next);
    setSettingsNotice(null);
    const preset = getPreset(next);
    setModel(preset.defaultModel);
    if (next !== 'custom') {
      setBaseUrl('');
    }
  };

  const buildDraftSettings = (): AISettings => ({
    provider,
    apiKey: apiKey.trim(),
    model: model.trim() || getPreset(provider).defaultModel,
    baseUrl: baseUrl.trim(),
  });

  const handleSaveSettings = () => {
    setSettingsNotice(null);
    const draft = buildDraftSettings();
    const preset = getPreset(draft.provider);

    if (draft.provider !== 'custom' && !draft.apiKey) {
      setSettingsNotice({ type: 'err', text: `Isi API key ${preset.label} terlebih dahulu.` });
      return;
    }
    if (draft.provider === 'custom' && !draft.baseUrl) {
      setSettingsNotice({ type: 'err', text: 'Isi Base URL untuk penyedia Custom.' });
      return;
    }
    if (!draft.model) {
      setSettingsNotice({ type: 'err', text: 'Nama model wajib diisi.' });
      return;
    }

    try {
      saveAISettings(draft);
      setSavedSettings(draft);
      setSettingsNotice({
        type: 'ok',
        text: `Pengaturan ${preset.label} disimpan di perangkat ini.`,
      });
    } catch {
      setSettingsNotice({
        type: 'err',
        text: 'Gagal menyimpan pengaturan ke penyimpanan perangkat.',
      });
    }
  };

  const handleTestConnection = async () => {
    setSettingsNotice(null);
    const draft = buildDraftSettings();
    const preset = getPreset(draft.provider);
    if (draft.provider !== 'custom' && !draft.apiKey) {
      setSettingsNotice({ type: 'err', text: `Isi API key ${preset.label} sebelum tes koneksi.` });
      return;
    }
    setTesting(true);
    try {
      const reply = await testDirectAIConnection(draft);
      setSettingsNotice({
        type: 'ok',
        text: `Terhubung ke ${preset.label}: "${reply.slice(0, 120)}"`,
      });
    } catch (err: unknown) {
      setSettingsNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Tes koneksi gagal.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDeleteKey = () => {
    clearAISettings();
    setSavedSettings(null);
    setApiKey('');
    setBaseUrl('');
    setModel(getPreset(provider).defaultModel);
    setSettingsNotice({
      type: 'ok',
      text: 'API key dihapus dari perangkat ini.',
    });
  };

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setError('');
    setInput('');

    const priorHistory = messages.slice(-10);
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setBusy(true);

    try {
      if (savedSettings) {
        const reply = await callDirectAI(savedSettings, clean, priorHistory);
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      } else {
        const res = await fetch(apiUrl('/api/chat'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: clean, history: priorHistory }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(
            'Server chat belum terhubung. Buka menu Pengaturan AI di kanan atas untuk memakai API key langsung di perangkat ini.'
          );
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Bintang belum bisa membalas sekarang.');
        }
        setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal terhubung ke AI Bintang.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const clearHistory = () => {
    setMessages([INITIAL_MESSAGE]);
    setError('');
    try {
      localStorage.removeItem(CHAT_HISTORY_KEY);
    } catch {
      // ignore
    }
  };

  const currentPreset = getPreset(provider);
  const subtitle = savedSettings
    ? `Asisten AI · ${getPreset(savedSettings.provider).label} (perangkat ini)`
    : 'Asisten AI · riwayat tersimpan di perangkat ini';

  return (
    <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 min-h-[calc(100dvh-20px)] flex flex-col anim-rise">
      <PageHeader
        title="Ngobrol dengan Bintang"
        subtitle={subtitle}
        onBack={onBack}
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSettingsNotice(null);
                setSettingsOpen((v) => !v);
              }}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                settingsOpen ? 'btn-accent' : 'surface-panel hover:opacity-90'
              }`}
              aria-label="Pengaturan AI"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pengaturan AI</span>
            </button>
            {messages.length > 1 && (
              <button
                type="button"
                onClick={clearHistory}
                className="min-h-[40px] px-3 rounded-xl surface-panel text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                aria-label="Hapus riwayat chat"
              >
                <Trash2 className="w-3.5 h-3.5 opacity-75" />
                <span className="hidden sm:inline">Bersihkan</span>
              </button>
            )}
          </div>
        }
      />

      {/* Panel Pengaturan AI (Key hanya disimpan lokal di perangkat) */}
      {settingsOpen && (
        <div className="surface-solid rounded-2xl p-4 sm:p-5 mb-4 space-y-4 border border-white/15 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-semibold leading-tight">Pengaturan AI</h3>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                API key hanya disimpan di perangkat ini dan dipanggil langsung{' '}
                {isNativeCapacitorApp() ? 'lewat CapacitorHttp.' : 'dari perangkat ini (di APK otomatis memakai CapacitorHttp).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="min-h-[34px] min-w-[34px] rounded-xl bg-white/10 hover:bg-white/18 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Tutup Pengaturan AI"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="ai-provider" className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                Penyedia AI
              </label>
              <select
                id="ai-provider"
                value={provider}
                onChange={(e) => handleSelectProvider(e.target.value as AIProviderId)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/45 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
              >
                {AI_PROVIDER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0f1024] text-white">
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {currentPreset.needsBaseUrl && (
              <div>
                <label htmlFor="ai-baseurl" className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                  Base URL (OpenAI-compatible)
                </label>
                <input
                  id="ai-baseurl"
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={currentPreset.defaultBaseUrl}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  autoComplete="off"
                />
              </div>
            )}

            <div>
              <label htmlFor="ai-model" className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                Nama Model
              </label>
              <input
                id="ai-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={currentPreset.defaultModel || 'contoh: gpt-4o-mini'}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                autoComplete="off"
              />
            </div>

            <div>
              <label htmlFor="ai-key" className="block text-xs mb-1" style={{ color: 'var(--theme-text-muted)' }}>
                API Key {currentPreset.needsBaseUrl ? '(opsional jika endpoint lokal)' : ''}
              </label>
              <div className="relative">
                <input
                  id="ai-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={currentPreset.keyPlaceholder}
                  className="w-full min-h-[42px] pl-3.5 pr-11 rounded-xl bg-black/35 border border-white/15 text-sm outline-none focus:border-[var(--theme-accent)]"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  aria-label={showKey ? 'Sembunyikan API key' : 'Tampilkan API key'}
                >
                  {showKey ? <EyeOff className="w-4 h-4 opacity-75" /> : <Eye className="w-4 h-4 opacity-75" />}
                </button>
              </div>
            </div>
          </div>

          {settingsNotice && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 border ${
                settingsNotice.type === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/30 text-rose-100'
              }`}
              role="alert"
            >
              {settingsNotice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words min-w-0">{settingsNotice.text}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSaveSettings}
              className="flex-1 min-w-[100px] min-h-[42px] px-4 rounded-xl btn-accent text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={testing}
              className="flex-1 min-w-[120px] min-h-[42px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
            >
              <PlugZap className="w-3.5 h-3.5" />
              <span>{testing ? 'Menguji...' : 'Tes Koneksi'}</span>
            </button>
            <button
              type="button"
              onClick={handleDeleteKey}
              className="min-h-[42px] px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Key</span>
            </button>
          </div>
        </div>
      )}

      <div className="surface-panel rounded-2xl flex-1 flex flex-col overflow-hidden min-h-[420px]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-end gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <img
                  src="/src/assets/images/companion_anime_idle_1798545916164.jpg"
                  alt="Avatar Bintang"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover object-top border border-white/25 shrink-0"
                />
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line shadow-md ${
                  m.role === 'user' ? 'btn-accent font-medium rounded-br-sm' : 'bg-white/10 text-white rounded-bl-sm border border-white/10'
                }`}
              >
                {m.role === 'assistant' && (
                  <p className="text-[11px] font-semibold mb-1" style={{ color: 'var(--theme-accent)' }}>
                    Bintang (AI)
                  </p>
                )}
                {m.text}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex items-end gap-2 justify-start">
              <img
                src="/src/assets/images/companion_anime_idle_1798545916164.jpg"
                alt="Avatar Bintang"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover object-top border border-white/25 shrink-0"
              />
              <div className="rounded-2xl rounded-bl-sm px-4 py-3 bg-white/10 border border-white/10 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent)] animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent)] animate-bounce" style={{ animationDelay: '140ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-accent)] animate-bounce" style={{ animationDelay: '280ms' }} />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-300 text-center px-2" role="alert">
              {error}
            </p>
          )}
          <div ref={endRef} />
        </div>

        {/* Starter chips */}
        {messages.length <= 2 && (
          <div className="px-4 pb-2 flex flex-wrap gap-1.5">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendMessage(s)}
                className="min-h-[34px] px-3 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 text-xs cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-3 border-t border-white/12 flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tulis pesan untuk Bintang (AI)..."
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-black/30 border border-white/15 text-sm outline-none focus:border-white/40"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="min-h-[46px] min-w-[46px] rounded-xl btn-accent flex items-center justify-center disabled:opacity-45 cursor-pointer"
            aria-label="Kirim pesan"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
