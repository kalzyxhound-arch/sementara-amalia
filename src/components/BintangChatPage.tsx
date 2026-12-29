import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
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

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setError('');
    setInput('');

    const priorHistory = messages.slice(-10);
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setBusy(true);

    try {
      const res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: clean, history: priorHistory }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Bintang belum bisa membalas sekarang.');
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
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

  return (
    <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 min-h-[calc(100dvh-20px)] flex flex-col anim-rise">
      <PageHeader
        title="Ngobrol dengan Bintang"
        subtitle="Asisten AI · riwayat tersimpan di perangkat ini"
        onBack={onBack}
        rightSlot={
          messages.length > 1 && (
            <button
              type="button"
              onClick={clearHistory}
              className="min-h-[40px] px-3 rounded-xl surface-panel text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              aria-label="Hapus riwayat chat"
            >
              <Trash2 className="w-3.5 h-3.5 opacity-75" />
              <span className="hidden sm:inline">Bersihkan</span>
            </button>
          )
        }
      />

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
