export type AIProviderId =
  | 'gemini'
  | 'openai'
  | 'claude'
  | 'openrouter'
  | 'groq'
  | 'custom';

export interface AISettings {
  provider: AIProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface DirectChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface ProviderPreset {
  id: AIProviderId;
  label: string;
  defaultModel: string;
  defaultBaseUrl: string;
  keyPlaceholder: string;
  needsBaseUrl: boolean;
}

export const AI_PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'gemini',
    label: 'Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyPlaceholder: 'AIza...',
    needsBaseUrl: false,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyPlaceholder: 'sk-...',
    needsBaseUrl: false,
  },
  {
    id: 'claude',
    label: 'Claude',
    defaultModel: 'claude-3-5-sonnet-latest',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    keyPlaceholder: 'sk-ant-...',
    needsBaseUrl: false,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultModel: 'openai/gpt-4o-mini',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'sk-or-...',
    needsBaseUrl: false,
  },
  {
    id: 'groq',
    label: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    keyPlaceholder: 'gsk_...',
    needsBaseUrl: false,
  },
  {
    id: 'custom',
    label: 'Custom (OpenAI-compatible)',
    defaultModel: '',
    defaultBaseUrl: 'https://api.example.com/v1',
    keyPlaceholder: 'API key penyedia custom',
    needsBaseUrl: true,
  },
];

export const AI_SETTINGS_STORAGE_KEY = 'semesta_amalia_ai_settings_v1';

const BINTANG_DIRECT_SYSTEM_PROMPT =
  'Kamu adalah Bintang, asisten AI yang hangat, sopan, dan ramah di dalam aplikasi Semesta Amalia. ' +
  'Jawab dalam Bahasa Indonesia yang santai, natural, dan tidak terlalu panjang. ' +
  'Kamu jujur bahwa kamu adalah asisten AI, bukan pengirim website ini, dan tidak berpura-pura menjadi dia.';

interface CapHttpRequest {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  data?: unknown;
  responseType?: 'json' | 'text';
  connectTimeout?: number;
  readTimeout?: number;
}

interface CapHttpResponse {
  status: number;
  data: unknown;
  headers?: Record<string, string>;
  url?: string;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    CapacitorHttp?: {
      request: (opts: CapHttpRequest) => Promise<CapHttpResponse>;
    };
  };
}

function getNativeHttp() {
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.CapacitorHttp?.request) {
    return cap.Plugins.CapacitorHttp;
  }
  return null;
}

export function isNativeCapacitorApp(): boolean {
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getPreset(provider: AIProviderId): ProviderPreset {
  return AI_PROVIDER_PRESETS.find((p) => p.id === provider) || AI_PROVIDER_PRESETS[0];
}

export function loadAISettings(): AISettings | null {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    if (!parsed || typeof parsed !== 'object') return null;
    const validIds = new Set<AIProviderId>(AI_PROVIDER_PRESETS.map((p) => p.id));
    const provider: AIProviderId = validIds.has(parsed.provider as AIProviderId)
      ? (parsed.provider as AIProviderId)
      : 'gemini';
    const preset = getPreset(provider);
    const apiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
    const model = typeof parsed.model === 'string' && parsed.model.trim()
      ? parsed.model.trim()
      : preset.defaultModel;
    const baseUrl = typeof parsed.baseUrl === 'string' ? parsed.baseUrl.trim() : '';
    if (!apiKey && provider !== 'custom') return null;
    if (!apiKey && provider === 'custom' && !baseUrl) return null;
    return { provider, apiKey, model, baseUrl };
  } catch {
    return null;
  }
}

export function saveAISettings(settings: AISettings): void {
  localStorage.setItem(
    AI_SETTINGS_STORAGE_KEY,
    JSON.stringify({
      provider: settings.provider,
      apiKey: settings.apiKey.trim(),
      model: settings.model.trim(),
      baseUrl: settings.baseUrl.trim(),
    })
  );
}

export function clearAISettings(): void {
  try {
    localStorage.removeItem(AI_SETTINGS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function validateHttpUrl(raw: string): string {
  const cleaned = raw.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('Base URL tidak valid. Gunakan format https://...');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Base URL hanya boleh menggunakan http:// atau https://.');
  }
  return cleaned;
}

function extractApiError(status: number, data: unknown): string {
  const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  let detail = '';
  if (obj) {
    const errField = obj.error;
    if (typeof errField === 'string') {
      detail = errField;
    } else if (errField && typeof errField === 'object') {
      const msg = (errField as Record<string, unknown>).message;
      if (typeof msg === 'string') detail = msg;
    } else if (typeof obj.message === 'string') {
      detail = obj.message;
    }
  } else if (typeof data === 'string') {
    detail = data.slice(0, 220);
  }

  const shortDetail = detail.trim().slice(0, 220);
  if (status === 401 || status === 403) {
    return shortDetail
      ? `API key ditolak (${status}): ${shortDetail}`
      : `API key tidak valid atau tidak memiliki izin (${status}). Periksa kembali key kamu.`;
  }
  if (status === 404) {
    return shortDetail
      ? `Endpoint atau model tidak ditemukan (404): ${shortDetail}`
      : 'Endpoint atau nama model tidak ditemukan (404). Periksa nama model dan Base URL.';
  }
  if (status === 429) {
    return shortDetail
      ? `Kuota/rate limit terlampaui (429): ${shortDetail}`
      : 'Kuota API sedang habis atau terlalu banyak permintaan (429).';
  }
  return shortDetail
    ? `Permintaan gagal (HTTP ${status}): ${shortDetail}`
    : `Permintaan gagal dengan status HTTP ${status}.`;
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: Record<string, unknown>
): Promise<{ status: number; data: unknown }> {
  const nativeHttp = getNativeHttp();
  if (nativeHttp) {
    const res = await nativeHttp.request({
      url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      data: body,
      responseType: 'json',
      connectTimeout: 20000,
      readTimeout: 45000,
    });
    let parsedData: unknown = res.data;
    if (typeof parsedData === 'string') {
      try {
        parsedData = JSON.parse(parsedData);
      } catch {
        // biarkan string mentah untuk pesan error
      }
    }
    return { status: res.status, data: parsedData };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // biarkan string mentah
  }
  return { status: res.status, data };
}

export async function callDirectAI(
  settings: AISettings,
  message: string,
  history: DirectChatMessage[]
): Promise<string> {
  const preset = getPreset(settings.provider);
  const apiKey = settings.apiKey.trim();
  const model = settings.model.trim() || preset.defaultModel;

  if (settings.provider !== 'custom' && !apiKey) {
    throw new Error(`API key ${preset.label} belum diisi.`);
  }
  if (!model) {
    throw new Error('Nama model wajib diisi.');
  }

  const trimmedHistory = history
    .slice(-10)
    .filter((h) => h.text.trim().length > 0)
    .map((h) => ({ role: h.role, text: h.text.trim().slice(0, 1500) }));

  // 1) Google Gemini (REST generateContent via header x-goog-api-key agar key tidak masuk URL)
  if (settings.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const contents = [
      ...trimmedHistory.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];
    const { status, data } = await postJson(
      url,
      { 'x-goog-api-key': apiKey },
      {
        systemInstruction: {
          parts: [{ text: BINTANG_DIRECT_SYSTEM_PROMPT }],
        },
        contents,
      }
    );
    if (status < 200 || status >= 300) {
      throw new Error(extractApiError(status, data));
    }
    const candidates = (data as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates;
    const reply = candidates?.[0]?.content?.parts
      ?.map((p) => (typeof p.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    if (!reply) {
      throw new Error('Respons Gemini kosong. Coba cek nama model atau kirim ulang.');
    }
    return reply;
  }

  // 2) Anthropic Claude
  if (settings.provider === 'claude') {
    const url = 'https://api.anthropic.com/v1/messages';
    const messages = [
      ...trimmedHistory.map((h) => ({
        role: h.role,
        content: h.text,
      })),
      { role: 'user', content: message },
    ];
    const { status, data } = await postJson(
      url,
      {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      {
        model,
        max_tokens: 1024,
        system: BINTANG_DIRECT_SYSTEM_PROMPT,
        messages,
      }
    );
    if (status < 200 || status >= 300) {
      throw new Error(extractApiError(status, data));
    }
    const contentBlocks = (data as { content?: { type?: string; text?: string }[] })?.content;
    const reply = contentBlocks
      ?.filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text as string)
      .join('')
      .trim();
    if (!reply) {
      throw new Error('Respons Claude kosong. Coba cek nama model atau kirim ulang.');
    }
    return reply;
  }

  // 3) OpenAI, OpenRouter, Groq, dan Custom (OpenAI-compatible)
  let url = '';
  const headers: Record<string, string> = {};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  if (settings.provider === 'custom') {
    if (!settings.baseUrl.trim()) {
      throw new Error('Base URL wajib diisi untuk penyedia Custom.');
    }
    const safeBase = validateHttpUrl(settings.baseUrl);
    url = safeBase.endsWith('/chat/completions')
      ? safeBase
      : `${safeBase}/chat/completions`;
  } else {
    url = `${preset.defaultBaseUrl}/chat/completions`;
  }

  const messages = [
    { role: 'system', content: BINTANG_DIRECT_SYSTEM_PROMPT },
    ...trimmedHistory.map((h) => ({ role: h.role, content: h.text })),
    { role: 'user', content: message },
  ];

  const { status, data } = await postJson(url, headers, {
    model,
    messages,
  });

  if (status < 200 || status >= 300) {
    throw new Error(extractApiError(status, data));
  }

  const choices = (data as { choices?: { message?: { content?: string } }[] })?.choices;
  const reply = choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error(`Respons ${preset.label} kosong. Coba cek nama model atau Base URL.`);
  }
  return reply;
}

export async function testDirectAIConnection(settings: AISettings): Promise<string> {
  return callDirectAI(
    settings,
    'Balas singkat dengan satu kalimat ramah: "Koneksi AI Bintang berhasil."',
    []
  );
}
