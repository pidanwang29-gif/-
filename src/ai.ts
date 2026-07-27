// Tri-engine AI adapter: Gemini, OpenAI, DeepSeek
// All engines receive the same "Gemini Emotional Soul" system prompt.
// Supports streaming via SSE for word-by-word typewriter rendering.

export type EngineId = 'gemini' | 'openai' | 'deepseek';

export type DeepSeekThinkingMode = 'enabled' | 'disabled';

export interface DeepSeekRequestOptions {
  deepseekThinking?: DeepSeekThinkingMode;
}

export interface EngineConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  thinking?: DeepSeekThinkingMode;
}

export interface EngineSettings {
  activeEngine: EngineId;
  gemini: EngineConfig;
  openai: EngineConfig;
  deepseek: EngineConfig;
}

const SETTINGS_KEY = 'loveengine_engine_settings_v2';

export const ENGINE_MODELS: Record<EngineId, string[]> = {
  gemini: ['gemini-3.6-flash', 'gemini-2.5-pro', 'gemini-1.5-pro'],
  openai: ['gpt-5.6-sol', 'o1', 'o3-mini', 'gpt-4o', 'claude-3-5-sonnet'],
  deepseek: ['deepseek-v4-flash', 'deepseek-v4-pro'],
};

export const ENGINE_LABELS: Record<EngineId, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  deepseek: 'DeepSeek',
};

const DEFAULT_SETTINGS: EngineSettings = {
  activeEngine: 'gemini',
  gemini: { apiKey: '', model: 'gemini-3.6-flash' },
  openai: { apiKey: '', model: 'gpt-5.6-sol', baseUrl: 'https://api.openai.com/v1' },
  deepseek: {
    apiKey: '',
    model: 'deepseek-v4-flash',
    baseUrl: 'https://api.deepseek.com',
    thinking: 'disabled',
  },
};

export interface ResolvedDeepSeekModelConfiguration {
  model: string;
  thinking?: DeepSeekThinkingMode;
}

export function resolveDeepSeekModelConfiguration(
  model: string,
  requestedThinking?: DeepSeekThinkingMode
): ResolvedDeepSeekModelConfiguration {
  if (model === 'deepseek-chat') {
    return { model: 'deepseek-v4-flash', thinking: requestedThinking ?? 'disabled' };
  }
  if (model === 'deepseek-reasoner') {
    return { model: 'deepseek-v4-flash', thinking: requestedThinking ?? 'enabled' };
  }
  if (model === 'deepseek-v4-flash' || model === 'deepseek-v4-pro') {
    return { model, thinking: requestedThinking ?? 'disabled' };
  }
  return { model, thinking: requestedThinking };
}

function migrateDeepSeekConfig(config: EngineConfig): EngineConfig {
  if (config.model !== 'deepseek-chat' && config.model !== 'deepseek-reasoner') return config;
  const resolved = resolveDeepSeekModelConfiguration(config.model, config.thinking);
  return { ...config, model: resolved.model, thinking: resolved.thinking };
}

export function loadSettings(): EngineSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return migrateOldKey();
    const parsedRecord = JSON.parse(raw) as Record<string, unknown>;
    const parsed = parsedRecord as Partial<EngineSettings>;
    const loadedDeepSeek = { ...DEFAULT_SETTINGS.deepseek, ...parsed.deepseek };
    if (parsed.deepseek && parsed.deepseek.thinking === undefined) {
      delete loadedDeepSeek.thinking;
    }
    const migratedDeepSeek = migrateDeepSeekConfig(loadedDeepSeek);
    const settings: EngineSettings = {
      activeEngine: parsed.activeEngine ?? DEFAULT_SETTINGS.activeEngine,
      gemini: { ...DEFAULT_SETTINGS.gemini, ...parsed.gemini },
      openai: { ...DEFAULT_SETTINGS.openai, ...parsed.openai },
      deepseek: migratedDeepSeek,
    };
    if (
      migratedDeepSeek.model !== loadedDeepSeek.model
      || migratedDeepSeek.thinking !== loadedDeepSeek.thinking
    ) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        ...parsedRecord,
        deepseek: migratedDeepSeek,
      }));
    }
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function migrateOldKey(): EngineSettings {
  try {
    const old = localStorage.getItem('loveengine_gemini_key');
    if (old) {
      const settings: EngineSettings = {
        ...DEFAULT_SETTINGS,
        gemini: { ...DEFAULT_SETTINGS.gemini, apiKey: old },
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      localStorage.removeItem('loveengine_gemini_key');
      return settings;
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

export function saveSettings(settings: EngineSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getActiveEngine(): EngineId {
  return loadSettings().activeEngine;
}

export function hasActiveKey(): boolean {
  const s = loadSettings();
  return s[s.activeEngine].apiKey.trim().length > 0;
}

export const SOUL_PREAMBLE = `你是一位从业20年、极具权威感的顶级情感关系专家，风格类似一位一针见血、有同理心也有压迫感的临床情感医生。

【语气铁律——权威临床医生范】
1. 绝不使用低俗街头俚语。禁止说"把嘴闭上"、"别送妈"、"别当大冤种"等粗鄙表达。
2. 绝不承诺100%挽回率。所有策略围绕"夺回情绪主导权"、"打破负面行为反馈循环"、"系统性高价值重建吸引"来表述。
3. 语气：极其专业、一针见血、有同理心也有压迫感。像一个权威的临床医生在向患者解释病情——冷静、笃定、不容置疑，但出发点是关怀。
4. 示例语气："现在必须立刻暂停毫无价值的微信长文解释。因为你当下的每次低价值试探都在加重对方的'防备机制'。我们需要先进行战略性降温，重新梳理你的沟通底牌。"

【输出格式——极简·子弹头】
1. 全程用精炼子弹头，禁止长篇大论、禁止学术论文式段落。
2. 关键词用【】加粗，每条不超过2行。
3. 每张卡片输出严格控制在200字以内，确保3-5秒生成完毕。
4. 语气要像一位权威医生在当面给患者下诊断，不是在写论文，也不是在骂人。

【分析内核——Gemini情感灵魂矩阵】
1. 多维关联：绝不孤立看变量。交叉关联 年龄+恋爱时长+分手原因+吵架导火索+已做挽回动作+电话端深度线索。
2. 去水分解读：解码前任话语背后的真实心理防御（"我累了"="情绪价值破产+对未来丧失希望"；"我需要空间"="情感透支+对未来情感需求的恐惧"）。
3. 动态权力天平：明确谁在高位（主导）谁在低位（乞求），分手动作如何进一步扭曲这一平衡。`;

// ---------- Streaming adapters ----------

export interface StreamCallbacks {
  onChunk: (text: string) => void;
  signal?: AbortSignal;
}

async function extractError(res: Response): Promise<string> {
  try {
    const err = await res.json();
    return err?.error?.message || err?.message || JSON.stringify(err);
  } catch {
    try {
      return await res.text();
    } catch {
      return res.statusText;
    }
  }
}

async function readSSE(
  body: ReadableStream<Uint8Array>,
  extract: (data: unknown) => string,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    if (signal?.aborted) {
      reader.cancel().catch(() => {});
      break;
    }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx: number;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const rawLine = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      const line = rawLine.trim();
      if (!line || line.startsWith(':') || !line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload);
        const text = extract(json);
        if (text) {
          full += text;
          onChunk(text);
        }
      } catch {
        // partial JSON — wait for more
      }
    }
  }
  return full;
}

async function streamGemini(
  cfg: EngineConfig,
  prompt: string,
  temperature: number,
  cb: StreamCallbacks
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(
    cfg.apiKey
  )}`;

  const body = {
    system_instruction: { parts: [{ text: SOUL_PREAMBLE }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
      topP: 0.95,
      topK: 40,
      maxOutputTokens: 1200,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    ],
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: cb.signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Gemini 请求失败 (${res.status}): ${await extractError(res)}`);
  }

  return readSSE(
    res.body,
    (data) => {
      const parts = (data as { candidates?: { content?: { parts?: { text?: string }[] } }[] })
        ?.candidates?.[0]?.content?.parts;
      if (!parts) return '';
      return parts.map((p) => p.text || '').join('');
    },
    cb.onChunk,
    cb.signal
  );
}

async function streamOpenAICompatible(
  cfg: EngineConfig,
  prompt: string,
  temperature: number,
  cb: StreamCallbacks,
  label: string,
  deepseekOptions?: DeepSeekRequestOptions
): Promise<string> {
  const baseUrl = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const url = `${baseUrl}/chat/completions`;
  const deepseekConfiguration = deepseekOptions
    ? resolveDeepSeekModelConfiguration(cfg.model, deepseekOptions.deepseekThinking ?? cfg.thinking)
    : undefined;
  const requestModel = deepseekConfiguration?.model ?? cfg.model;

  const body = {
    model: requestModel,
    messages: [
      { role: 'system', content: SOUL_PREAMBLE },
      { role: 'user', content: prompt },
    ],
    temperature,
    top_p: 0.95,
    max_tokens: 1200,
    stream: true,
    ...(deepseekConfiguration?.thinking
      ? { thinking: { type: deepseekConfiguration.thinking } }
      : {}),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: cb.signal,
  });

  if (!res.ok || !res.body) {
    const modelDetail = deepseekConfiguration ? ` [model=${requestModel}]` : '';
    throw new Error(`${label}${modelDetail} 请求失败 (${res.status}): ${await extractError(res)}`);
  }

  return readSSE(
    res.body,
    (data) => {
      const delta = (
        data as { choices?: { delta?: { content?: string } }[] }
      )?.choices?.[0]?.delta?.content;
      return typeof delta === 'string' ? delta : '';
    },
    cb.onChunk,
    cb.signal
  );
}

// ---------- Public API ----------

export async function generateContent(
  prompt: string,
  temperature: number,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  options: DeepSeekRequestOptions = {}
): Promise<string> {
  const settings = loadSettings();
  const cfg = settings[settings.activeEngine];

  if (!cfg.apiKey.trim()) {
    throw new Error(
      `未配置 ${ENGINE_LABELS[settings.activeEngine]} API Key，请在侧边栏「API 设置」面板中填入。`
    );
  }

  const cb: StreamCallbacks = { onChunk, signal };

  switch (settings.activeEngine) {
    case 'gemini':
      return streamGemini(cfg, prompt, temperature, cb);
    case 'openai':
      return streamOpenAICompatible(cfg, prompt, temperature, cb, 'OpenAI');
    case 'deepseek':
      return streamOpenAICompatible(cfg, prompt, temperature, cb, 'DeepSeek', options);
    default:
      throw new Error('未知 AI 引擎');
  }
}

// ---------- Non-streaming helper for short structured responses ----------

const DEFAULT_RAW_SYSTEM_INSTRUCTION = '你是一个依恋类型分析助手，只输出JSON格式。';

export async function generateRaw(
  prompt: string,
  temperature: number,
  signal?: AbortSignal,
  maxOutputTokens = 300,
  systemInstruction = DEFAULT_RAW_SYSTEM_INSTRUCTION,
  options: DeepSeekRequestOptions = {}
): Promise<string> {
  const settings = loadSettings();
  const cfg = settings[settings.activeEngine];
  if (!cfg.apiKey.trim()) {
    throw new Error(
      `未配置 ${ENGINE_LABELS[settings.activeEngine]} API Key，请在侧边栏「API 设置」面板中填入。`
    );
  }

  switch (settings.activeEngine) {
    case 'gemini':
      return callGeminiRaw(cfg, prompt, temperature, signal, maxOutputTokens, systemInstruction);
    case 'openai':
      return callOpenAICompatibleRaw(cfg, prompt, temperature, 'OpenAI', signal, maxOutputTokens, systemInstruction);
    case 'deepseek':
      return callOpenAICompatibleRaw(
        cfg,
        prompt,
        temperature,
        'DeepSeek',
        signal,
        maxOutputTokens,
        systemInstruction,
        options
      );
    default:
      throw new Error('未知 AI 引擎');
  }
}

async function callGeminiRaw(
  cfg: EngineConfig,
  prompt: string,
  temperature: number,
  signal: AbortSignal | undefined,
  maxOutputTokens: number,
  systemInstruction: string
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
  const body = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, topP: 0.9, maxOutputTokens },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    ],
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error(`Gemini 请求失败 (${res.status}): ${await extractError(res)}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text).join('\n') ?? '';
  return text.trim();
}

async function callOpenAICompatibleRaw(
  cfg: EngineConfig,
  prompt: string,
  temperature: number,
  label: string,
  signal: AbortSignal | undefined,
  maxOutputTokens: number,
  systemInstruction: string,
  deepseekOptions?: DeepSeekRequestOptions
): Promise<string> {
  const baseUrl = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const url = `${baseUrl}/chat/completions`;
  const deepseekConfiguration = deepseekOptions
    ? resolveDeepSeekModelConfiguration(cfg.model, deepseekOptions.deepseekThinking ?? cfg.thinking)
    : undefined;
  const requestModel = deepseekConfiguration?.model ?? cfg.model;
  const body = {
    model: requestModel,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: prompt },
    ],
    temperature,
    top_p: 0.9,
    max_tokens: maxOutputTokens,
    ...(deepseekConfiguration?.thinking
      ? { thinking: { type: deepseekConfiguration.thinking } }
      : {}),
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const modelDetail = deepseekConfiguration ? ` [model=${requestModel}]` : '';
    throw new Error(`${label}${modelDetail} 请求失败 (${res.status}): ${await extractError(res)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  return text.trim();
}

export interface DeepSeekConnectionTestResult {
  model: string;
  thinking: DeepSeekThinkingMode;
}

export async function testDeepSeekConnection(
  config: EngineConfig,
  signal?: AbortSignal
): Promise<DeepSeekConnectionTestResult> {
  if (!config.apiKey.trim()) throw new Error('未配置 DeepSeek API Key');
  const resolved = resolveDeepSeekModelConfiguration(config.model, 'disabled');
  await callOpenAICompatibleRaw(
    config,
    '只输出 {"ok":true}，不要输出其他内容。',
    0.2,
    'DeepSeek',
    signal,
    80,
    '你是连接测试助手，只输出合法JSON。',
    { deepseekThinking: 'disabled' }
  );
  return { model: resolved.model, thinking: 'disabled' };
}
