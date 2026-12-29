/**
 * Verifikasi password 100% lokal (offline) menggunakan SHA-256 + salt.
 * Tidak menyimpan password dalam teks asli di dalam kode maupun localStorage.
 *
 * Cara mengganti hash default sebelum build APK:
 *   node -e "const c=require('crypto'); const s=c.randomBytes(16).toString('hex'); const h=c.createHash('sha256').update(s+':PASSWORD_BARU','utf8').digest('hex'); console.log({salt:s,hash:h});"
 * Lalu tempel nilai salt & hash baru ke DEFAULT_GATE_AUTH / DEFAULT_ADMIN_AUTH di bawah.
 */

export interface StoredPasswordHash {
  salt: string;
  hash: string;
}

const DEFAULT_GATE_AUTH: StoredPasswordHash = {
  salt: '695926f6978e391974fd3274afcfb8d8',
  hash: '5006787da93458d4bb14f24b6764560bbee86ddb086670ce6dedd67956c3dea8',
};

const DEFAULT_ADMIN_AUTH: StoredPasswordHash = {
  salt: '16892e4a739024647977ac76830b57d6',
  hash: 'c595c9d1be6abc7f73e7770b627f535d568c12f582f0962a4b16843e9c0b5342',
};

const GATE_OVERRIDE_KEY = 'semesta_amalia_gate_hash_v1';
const ADMIN_OVERRIDE_KEY = 'semesta_amalia_admin_hash_v1';

// Pure-JS SHA-256 fallback (for rare non-secure contexts where crypto.subtle is unavailable).
function sha256FallbackHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

async function computeSaltedSha256Hex(salt: string, password: string): Promise<string> {
  const payload = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const data = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256FallbackHex(payload);
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function loadOverride(key: string): StoredPasswordHash | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPasswordHash>;
    if (typeof parsed?.salt === 'string' && typeof parsed?.hash === 'string' && parsed.salt && parsed.hash) {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

function saveOverride(key: string, entry: StoredPasswordHash): void {
  localStorage.setItem(key, JSON.stringify(entry));
}

export async function verifyGatePassword(input: string): Promise<boolean> {
  const clean = input.trim();
  if (!clean) return false;
  const active = loadOverride(GATE_OVERRIDE_KEY) || DEFAULT_GATE_AUTH;
  const candidate = await computeSaltedSha256Hex(active.salt, clean);
  return timingSafeEqualHex(candidate, active.hash);
}

export async function updateGatePassword(newPassword: string): Promise<void> {
  const clean = newPassword.trim();
  if (clean.length < 4 || clean.length > 100) {
    throw new Error('Password gerbang minimal 4 karakter.');
  }
  const salt = generateSaltHex();
  const hash = await computeSaltedSha256Hex(salt, clean);
  saveOverride(GATE_OVERRIDE_KEY, { salt, hash });
}

export async function verifyAdminPassword(input: string): Promise<boolean> {
  const clean = input.trim();
  if (!clean) return false;
  const active = loadOverride(ADMIN_OVERRIDE_KEY) || DEFAULT_ADMIN_AUTH;
  const candidate = await computeSaltedSha256Hex(active.salt, clean);
  return timingSafeEqualHex(candidate, active.hash);
}

export async function updateAdminPassword(newPassword: string): Promise<void> {
  const clean = newPassword.trim();
  if (clean.length < 4 || clean.length > 100) {
    throw new Error('Password Admin minimal 4 karakter.');
  }
  const salt = generateSaltHex();
  const hash = await computeSaltedSha256Hex(salt, clean);
  saveOverride(ADMIN_OVERRIDE_KEY, { salt, hash });
}

export function resetPasswordsToDefault(): void {
  try {
    localStorage.removeItem(GATE_OVERRIDE_KEY);
    localStorage.removeItem(ADMIN_OVERRIDE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasCustomGatePassword(): boolean {
  return Boolean(loadOverride(GATE_OVERRIDE_KEY));
}

export function hasCustomAdminPassword(): boolean {
  return Boolean(loadOverride(ADMIN_OVERRIDE_KEY));
}

export function createLocalSessionToken(): string {
  return `local-${generateSaltHex()}`;
}
