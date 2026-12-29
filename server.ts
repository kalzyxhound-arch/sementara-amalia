import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { BINTANG_SYSTEM_INSTRUCTION } from './server/bintangPrompt.ts';
import { loadAndPaginateBook, type BookPayload } from './server/bookPagination.ts';

const app = express();

// Allow Capacitor APK (Android/iOS) and optional configured origins to call this backend.
const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);
const EXTRA_ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/+$/, '') : '';
  if (origin && (DEFAULT_ALLOWED_ORIGINS.has(origin) || EXTRA_ALLOWED_ORIGINS.has(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '16mb' }));

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Session tokens stored server-side in memory (cleared on restart).
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const activeSessions = new Map<string, number>();
const adminSessions = new Map<string, number>();

// Optional claimed password hashes (when env vars are not configured yet).
let claimedPasswordHash: string | null = null;
let claimedSalt: string | null = null;
let claimedAdminHash: string | null = null;
let claimedAdminSalt: string | null = null;

// Simple in-memory rate limiting for auth endpoints.
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

// Persistent custom photos & music metadata added via Admin Panel.
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const MEDIA_JSON_PATH = path.join(DATA_DIR, 'custom-media.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const MUSIC_DIR = path.resolve(process.cwd(), 'public', 'music');

interface CustomPhoto {
  id: string;
  judul: string;
  tanggal: string;
  src: string;
  cerita: string;
  tema: string;
  localFile?: string;
}

interface CustomTrack {
  id: string;
  judul: string;
  artis: string;
  file: string;
  localFile?: string;
}

interface CustomMediaStore {
  photos: CustomPhoto[];
  tracks: CustomTrack[];
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadMediaStore(): CustomMediaStore {
  try {
    if (!fs.existsSync(MEDIA_JSON_PATH)) {
      return { photos: [], tracks: [] };
    }
    const raw = JSON.parse(fs.readFileSync(MEDIA_JSON_PATH, 'utf-8'));
    return {
      photos: Array.isArray(raw?.photos) ? raw.photos : [],
      tracks: Array.isArray(raw?.tracks) ? raw.tracks : [],
    };
  } catch {
    return { photos: [], tracks: [] };
  }
}

function saveMediaStore(store: CustomMediaStore) {
  ensureDir(DATA_DIR);
  fs.writeFileSync(MEDIA_JSON_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function isSafeUrl(raw: string): boolean {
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

function deleteLocalUploadSafe(baseDir: string, filename?: string) {
  if (!filename) return;
  const safeName = path.basename(filename);
  const full = path.resolve(baseDir, safeName);
  if (!full.startsWith(baseDir + path.sep)) return;
  if (fs.existsSync(full)) {
    fs.unlinkSync(full);
  }
}

// Cached verbatim book payload loaded server-side only.
let cachedBook: BookPayload | null = null;

function getBook(): BookPayload {
  if (!cachedBook) {
    cachedBook = loadAndPaginateBook();
  }
  return cachedBook;
}

function getEnvPassword(): string {
  return (process.env.GATE_PASSWORD || '').trim();
}

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function issueSessionToken(): string {
  const token = crypto.randomBytes(32).toString('base64url');
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const expiresAt = activeSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function issueAdminToken(): string {
  const token = crypto.randomBytes(32).toString('base64url');
  adminSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function isAdminTokenValid(token: string | null): boolean {
  if (!token) return false;
  const expiresAt = adminSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!isTokenValid(token)) {
    res.status(401).json({ error: 'Sesi tidak valid. Silakan buka gerbang terlebih dahulu.' });
    return;
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!isAdminTokenValid(token)) {
    res.status(401).json({ error: 'Akses Admin ditolak. Silakan masuk ke halaman Admin terlebih dahulu.' });
    return;
  }
  next();
}

function checkRateLimit(req: Request): boolean {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

// ---------- AUTH ROUTES ----------

app.get('/api/auth/status', (req: Request, res: Response) => {
  const envPass = getEnvPassword();
  const envManaged = envPass.length > 0;
  const configured = envManaged || Boolean(claimedPasswordHash && claimedSalt);
  const authenticated = isTokenValid(extractBearer(req));
  res.json({ configured, envManaged, authenticated });
});

app.post('/api/auth/setup', (req: Request, res: Response) => {
  if (!checkRateLimit(req)) {
    res.status(429).json({ error: 'Terlalu banyak percobaan. Tunggu sebentar ya.' });
    return;
  }

  const envPass = getEnvPassword();
  if (envPass.length > 0) {
    res.status(403).json({ error: 'Password sudah diatur lewat konfigurasi server.' });
    return;
  }
  if (claimedPasswordHash && claimedSalt) {
    res.status(403).json({ error: 'Password gerbang sudah pernah diatur.' });
    return;
  }

  const rawPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (rawPassword.length < 4 || rawPassword.length > 100) {
    res.status(400).json({ error: 'Password minimal 4 karakter dan maksimal 100 karakter.' });
    return;
  }

  const { hash, salt } = hashPassword(rawPassword);
  claimedPasswordHash = hash;
  claimedSalt = salt;

  const token = issueSessionToken();
  res.status(201).json({ ok: true, token });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  if (!checkRateLimit(req)) {
    res.status(429).json({ error: 'Terlalu banyak percobaan. Tunggu sebentar ya.' });
    return;
  }

  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!rawPassword || rawPassword.length > 100) {
    res.status(400).json({ error: 'Masukkan password terlebih dahulu.' });
    return;
  }

  const envPass = getEnvPassword();
  let matched = false;

  if (envPass.length > 0) {
    matched = timingSafeMatch(rawPassword.trim(), envPass);
  } else if (claimedPasswordHash && claimedSalt) {
    const attempt = hashPassword(rawPassword.trim(), claimedSalt);
    matched = timingSafeMatch(attempt.hash, claimedPasswordHash);
  } else {
    res.status(409).json({ error: 'Password gerbang belum diatur. Silakan atur terlebih dahulu.' });
    return;
  }

  if (!matched) {
    res.status(401).json({ error: 'Password belum cocok. Coba periksa lagi, ya.' });
    return;
  }

  const token = issueSessionToken();
  res.json({ ok: true, token });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = extractBearer(req);
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

// ---------- PUBLIC CUSTOM MEDIA LIST (Merged into Gallery & Music Player) ----------

app.get('/api/media', (_req: Request, res: Response) => {
  const store = loadMediaStore();
  res.json({
    photos: store.photos.map(({ localFile: _omit, ...rest }) => rest),
    tracks: store.tracks.map(({ localFile: _omit, ...rest }) => rest),
  });
});

// ---------- ADMIN AUTH & CONTENT MANAGEMENT ROUTES ----------

app.get('/api/admin/status', (req: Request, res: Response) => {
  const envAdmin = getEnvAdminPassword();
  const envManaged = envAdmin.length > 0;
  const configured = envManaged || Boolean(claimedAdminHash && claimedAdminSalt);
  const authenticated = isAdminTokenValid(extractBearer(req));
  const aiConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const store = loadMediaStore();
  res.json({
    configured,
    envManaged,
    authenticated,
    aiConfigured,
    customPhotoCount: store.photos.length,
    customMusicCount: store.tracks.length,
  });
});

app.post('/api/admin/setup', (req: Request, res: Response) => {
  if (!checkRateLimit(req)) {
    res.status(429).json({ error: 'Terlalu banyak percobaan. Tunggu sebentar ya.' });
    return;
  }
  const envAdmin = getEnvAdminPassword();
  if (envAdmin.length > 0) {
    res.status(403).json({ error: 'Password Admin sudah diatur lewat variabel ADMIN_PASSWORD di server.' });
    return;
  }
  if (claimedAdminHash && claimedAdminSalt) {
    res.status(403).json({ error: 'Password Admin sudah pernah diatur.' });
    return;
  }
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (rawPassword.length < 4 || rawPassword.length > 100) {
    res.status(400).json({ error: 'Password Admin minimal 4 karakter.' });
    return;
  }
  const { hash, salt } = hashPassword(rawPassword);
  claimedAdminHash = hash;
  claimedAdminSalt = salt;
  res.status(201).json({ ok: true, token: issueAdminToken() });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  if (!checkRateLimit(req)) {
    res.status(429).json({ error: 'Terlalu banyak percobaan. Tunggu sebentar ya.' });
    return;
  }
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!rawPassword || rawPassword.length > 100) {
    res.status(400).json({ error: 'Masukkan password Admin terlebih dahulu.' });
    return;
  }

  const envAdmin = getEnvAdminPassword();
  let matched = false;

  if (envAdmin.length > 0) {
    matched = timingSafeMatch(rawPassword.trim(), envAdmin);
  } else if (claimedAdminHash && claimedAdminSalt) {
    const attempt = hashPassword(rawPassword.trim(), claimedAdminSalt);
    matched = timingSafeMatch(attempt.hash, claimedAdminHash);
  } else {
    res.status(409).json({ error: 'Password Admin belum diatur. Silakan atur terlebih dahulu.' });
    return;
  }

  if (!matched) {
    res.status(401).json({ error: 'Password Admin belum cocok.' });
    return;
  }
  res.json({ ok: true, token: issueAdminToken() });
});

app.post('/api/admin/logout', (req: Request, res: Response) => {
  const token = extractBearer(req);
  if (token) adminSessions.delete(token);
  res.json({ ok: true });
});

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const ALLOWED_AUDIO_MIME: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
};

app.post('/api/admin/photos', requireAdmin, (req: Request, res: Response) => {
  const judul = typeof req.body?.judul === 'string' ? req.body.judul.trim().slice(0, 80) : '';
  const tanggal = typeof req.body?.tanggal === 'string' ? req.body.tanggal.trim().slice(0, 40) : '';
  const cerita = typeof req.body?.cerita === 'string' ? req.body.cerita.trim().slice(0, 500) : '';
  const tema = typeof req.body?.tema === 'string' ? req.body.tema.trim().slice(0, 40) : 'Galaksi';
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const fileDataUrl = typeof req.body?.fileDataUrl === 'string' ? req.body.fileDataUrl.trim() : '';

  if (!judul) {
    res.status(400).json({ error: 'Judul foto wajib diisi.' });
    return;
  }

  let src = '';
  let localFile: string | undefined;

  if (fileDataUrl) {
    const match = fileDataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Format file gambar tidak valid.' });
      return;
    }
    const ext = ALLOWED_IMAGE_MIME[match[1].toLowerCase()];
    if (!ext) {
      res.status(400).json({ error: 'Format foto yang didukung: JPG, PNG, WebP, atau GIF.' });
      return;
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'Ukuran foto maksimal 4 MB.' });
      return;
    }
    ensureDir(UPLOADS_DIR);
    localFile = `photo-${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, localFile), buf);
    src = `/uploads/${localFile}`;
  } else if (isSafeUrl(url)) {
    src = url;
  } else {
    res.status(400).json({ error: 'Unggah file foto atau masukkan URL gambar http/https yang valid.' });
    return;
  }

  const store = loadMediaStore();
  const item: CustomPhoto = {
    id: `custom-photo-${Date.now()}`,
    judul,
    tanggal: tanggal || new Date().toLocaleDateString('id-ID'),
    src,
    cerita: cerita || 'Momen tersimpan dari halaman Admin.',
    tema,
    localFile,
  };
  store.photos.push(item);
  saveMediaStore(store);

  const { localFile: _omit, ...publicItem } = item;
  res.status(201).json({ ok: true, photo: publicItem });
});

app.delete('/api/admin/photos/:id', requireAdmin, (req: Request, res: Response) => {
  const targetId = String(req.params.id || '');
  const store = loadMediaStore();
  const found = store.photos.find((p) => p.id === targetId);
  if (!found) {
    res.status(404).json({ error: 'Foto tidak ditemukan.' });
    return;
  }
  deleteLocalUploadSafe(UPLOADS_DIR, found.localFile);
  store.photos = store.photos.filter((p) => p.id !== targetId);
  saveMediaStore(store);
  res.json({ ok: true });
});

app.post('/api/admin/music', requireAdmin, (req: Request, res: Response) => {
  const judul = typeof req.body?.judul === 'string' ? req.body.judul.trim().slice(0, 80) : '';
  const artis = typeof req.body?.artis === 'string' ? req.body.artis.trim().slice(0, 60) : 'Pilihan Felix';
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const fileDataUrl = typeof req.body?.fileDataUrl === 'string' ? req.body.fileDataUrl.trim() : '';

  if (!judul) {
    res.status(400).json({ error: 'Judul lagu wajib diisi.' });
    return;
  }

  let file = '';
  let localFile: string | undefined;

  if (fileDataUrl) {
    const match = fileDataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Format file audio tidak valid.' });
      return;
    }
    const ext = ALLOWED_AUDIO_MIME[match[1].toLowerCase()];
    if (!ext) {
      res.status(400).json({ error: 'Format audio yang didukung: MP3, M4A, WAV, OGG, atau WebM.' });
      return;
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) {
      res.status(413).json({ error: 'Ukuran file audio maksimal 12 MB.' });
      return;
    }
    ensureDir(MUSIC_DIR);
    localFile = `custom-${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(MUSIC_DIR, localFile), buf);
    file = `/music/${localFile}`;
  } else if (isSafeUrl(url)) {
    file = url;
  } else {
    res.status(400).json({ error: 'Unggah file MP3/M4A atau masukkan URL audio yang valid.' });
    return;
  }

  const store = loadMediaStore();
  const track: CustomTrack = {
    id: `custom-track-${Date.now()}`,
    judul,
    artis,
    file,
    localFile,
  };
  store.tracks.push(track);
  saveMediaStore(store);

  const { localFile: _omit, ...publicTrack } = track;
  res.status(201).json({ ok: true, track: publicTrack });
});

app.delete('/api/admin/music/:id', requireAdmin, (req: Request, res: Response) => {
  const targetId = String(req.params.id || '');
  const store = loadMediaStore();
  const found = store.tracks.find((t) => t.id === targetId);
  if (!found) {
    res.status(404).json({ error: 'Lagu tidak ditemukan.' });
    return;
  }
  deleteLocalUploadSafe(MUSIC_DIR, found.localFile);
  store.tracks = store.tracks.filter((t) => t.id !== targetId);
  saveMediaStore(store);
  res.json({ ok: true });
});

// ---------- PROTECTED BOOK ROUTE ----------

app.get('/api/book', requireAuth, (_req: Request, res: Response) => {
  try {
    const book = getBook();
    res.json(book);
  } catch {
    res.status(500).json({ error: 'Buku belum bisa dimuat dari server.' });
  }
});

// ---------- PROTECTED AI CHAT ("BINTANG") ROUTE ----------

let cachedGemini: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return null;
  if (!cachedGemini) {
    cachedGemini = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGemini;
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

app.post('/api/chat', requireAuth, async (req: Request, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    res.status(400).json({ error: 'Tulis pesan terlebih dahulu.' });
    return;
  }
  if (message.length > 2000) {
    res.status(400).json({ error: 'Pesan terlalu panjang (maksimal 2000 karakter).' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Layanan AI Bintang belum aktif karena GEMINI_API_KEY belum tersedia di server.',
    });
    return;
  }

  const rawHistory: unknown[] = Array.isArray(req.body?.history) ? req.body.history : [];
  const safeHistory: IncomingHistoryItem[] = rawHistory
    .slice(-10)
    .filter(
      (item): item is IncomingHistoryItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as IncomingHistoryItem).role === 'user' ||
          (item as IncomingHistoryItem).role === 'assistant') &&
        typeof (item as IncomingHistoryItem).text === 'string' &&
        (item as IncomingHistoryItem).text.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 1500),
    }));

  const inputSteps = safeHistory.map((item) =>
    item.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: item.text }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: item.text }] }
  );

  inputSteps.push({
    type: 'user_input' as const,
    content: [{ type: 'text' as const, text: message }],
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputSteps,
      system_instruction: BINTANG_SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Bintang belum bisa menjawab saat ini. Coba lagi sebentar.' });
      return;
    }

    res.json({ reply, isAI: true, name: 'Bintang' });
  } catch (err: unknown) {
    const errObj = err as { status?: number; message?: string };
    const status = typeof errObj?.status === 'number' ? errObj.status : 500;
    if (status === 429) {
      res.status(429).json({
        error: 'Kuota Gemini sedang penuh. Coba beberapa saat lagi, ya.',
      });
      return;
    }
    if (status === 401 || status === 403) {
      res.status(502).json({
        error: 'Konfigurasi GEMINI_API_KEY di server perlu diperiksa kembali.',
      });
      return;
    }
    res.status(502).json({
      error: 'Koneksi ke AI Bintang sedang terganggu. Coba kirim ulang sebentar lagi.',
    });
  }
});

// ---------- STATIC / VITE MIDDLEWARE ----------

async function startServer() {
  ensureDir(UPLOADS_DIR);
  ensureDir(MUSIC_DIR);
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/music', express.static(MUSIC_DIR));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Semesta Amalia server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
