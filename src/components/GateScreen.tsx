import { type FormEvent, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, MailOpen } from 'lucide-react';
import { SITE_CONFIG } from '@/config.js';
import { AnimeCompanion4D } from './AnimeCompanion4D';

interface GateScreenProps {
  configured: boolean;
  envManaged: boolean;
  stage: 'password' | 'amplop';
  envelopeOpen: boolean;
  accentColor: string;
  secondaryColor: string;
  onSetup: (password: string) => Promise<void>;
  onLogin: (password: string) => Promise<void>;
  onOpenEnvelope: () => void;
  onEnterUniverse: () => void;
}

export function GateScreen({
  configured,
  envManaged,
  stage,
  envelopeOpen,
  accentColor,
  secondaryColor,
  onSetup,
  onLogin,
  onOpenEnvelope,
  onEnterUniverse,
}: GateScreenProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!configured && !envManaged) {
      if (password.trim().length < 4) {
        setError('Buat password minimal 4 karakter, ya.');
        return;
      }
      if (password !== confirm) {
        setError('Konfirmasi password belum sama.');
        return;
      }
      setBusy(true);
      try {
        await onSetup(password.trim());
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal menyimpan password.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!password.trim()) {
      setError('Masukkan password terlebih dahulu.');
      return;
    }

    setBusy(true);
    try {
      await onLogin(password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Password belum cocok.');
    } finally {
      setBusy(false);
    }
  };

  if (stage === 'amplop') {
    return (
      <div className="relative z-10 min-h-dvh w-full flex flex-col items-center justify-end pb-12 px-5 pointer-events-none">
        <div className="text-center max-w-md pointer-events-auto anim-rise">
          <div className="celestial-rule w-28 mx-auto mb-3.5" />
          <p className="text-xs tracking-wide mb-2" style={{ color: 'var(--theme-accent)' }}>
            Gerbang terbuka · Ketuk amplop 3D di atas
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-5 hero-glow-text leading-tight" style={{ textWrap: 'balance' }}>
            {envelopeOpen ? 'Selamat datang di Semesta Amalia' : 'Sebuah amplop untukmu, Amalia'}
          </h1>
          <div className="flex items-center justify-center gap-3">
            {!envelopeOpen ? (
              <button
                type="button"
                onClick={onOpenEnvelope}
                className="min-h-[50px] px-8 rounded-2xl btn-accent text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <MailOpen className="w-4 h-4" />
                <span>Buka Amplop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onEnterUniverse}
                className="min-h-[50px] px-9 rounded-2xl btn-accent text-sm font-semibold cursor-pointer"
              >
                Masuk ke Semesta
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 min-h-dvh w-full flex flex-col items-center justify-between gap-2 px-5 pt-7 pb-6 pointer-events-none">
      {/* Movie-poster top title leaving glowing 4D anime companion completely unobstructed */}
      <div className="text-center max-w-md anim-rise">
        <div className="celestial-rule w-24 mx-auto mb-2.5" />
        <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-none tracking-tight hero-glow-text" style={{ textWrap: 'balance' }}>
          {SITE_CONFIG.judul}
        </h1>
        <p className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--theme-text-muted)' }}>
          {SITE_CONFIG.subjudul}
        </p>
      </div>

      {/* Interactive 4D Anime Companion greeting */}
      <div className="pointer-events-auto my-auto flex items-center justify-center">
        <AnimeCompanion4D
          accentColor={accentColor}
          secondaryColor={secondaryColor}
          size="gate"
          showControls={false}
        />
      </div>

      {/* Bottom pearlescent gate card */}
      <div className="w-full max-w-sm surface-panel rounded-3xl p-6 pointer-events-auto anim-rise">
        <div className="flex items-center gap-2 mb-1.5" style={{ color: 'var(--theme-accent)' }}>
          {configured ? <Lock className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
          <span className="text-xs font-medium tracking-wide">
            {configured ? 'Gerbang Pribadi' : 'Pengaturan Awal'}
          </span>
        </div>

        <p className="text-xs sm:text-sm mb-4 leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
          {configured
            ? 'Masukkan kata sandi untuk membuka amplop dan seluruh cerita di dalamnya.'
            : 'Atur password pertama kali untuk melindungi buku dan isi website ini (disimpan terenkripsi di server).'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="gate-password" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
              {configured ? 'Password' : 'Buat Password Baru'}
            </label>
            <div className="relative">
              <input
                id="gate-password"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={configured ? 'current-password' : 'new-password'}
                placeholder={configured ? 'Masukkan password...' : 'Minimal 4 karakter'}
                className="w-full min-h-[46px] pl-3.5 pr-11 rounded-xl bg-black/25 border border-white/15 text-sm outline-none focus:border-white/45 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-1 top-1 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPass ? <EyeOff className="w-4 h-4 opacity-75" /> : <Eye className="w-4 h-4 opacity-75" />}
              </button>
            </div>
          </div>

          {!configured && !envManaged && (
            <div>
              <label htmlFor="gate-confirm" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                Ulangi Password
              </label>
              <input
                id="gate-confirm"
                type={showPass ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="Ketik ulang password"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/25 border border-white/15 text-sm outline-none focus:border-white/45 transition-colors"
              />
            </div>
          )}

          {error && (
            <p className="text-xs leading-relaxed text-rose-300" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl btn-accent text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Memeriksa...' : configured ? 'Buka Gerbang' : 'Simpan & Buka Gerbang'}
          </button>
        </form>

        {!configured && !envManaged && (
          <p className="mt-4 text-[11px] leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
            Tip: Kamu juga bisa menyetel <span className="font-mono">GATE_PASSWORD</span> permanen lewat pengaturan Secrets di server.
          </p>
        )}
      </div>
    </div>
  );
}
