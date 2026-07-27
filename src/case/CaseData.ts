import {
  CaseData,
  CaseFieldSources,
  ContactStatus,
  DEFAULT_CASE_DATA,
  DEFAULT_CASE_FIELD_SOURCES,
  DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS,
  DEFAULT_EIGHT_QUESTION_STATE,
  EightQuestionConversationProgressState,
  EightQuestionFieldStatus,
  EightQuestionState,
  WeChatInputs,
} from '../types';

export const CASE_FIELD_KEYS: (keyof CaseData)[] = [
  'age',
  'duration',
  'breakupReason',
  'fightTrigger',
  'whoBrokeUp',
  'breakupDays',
  'actions',
  'contactStatus',
];

export const CASE_FIELD_LABELS: Record<keyof CaseData, string> = {
  age: '双方年龄',
  duration: '恋爱时间',
  breakupReason: '分手原因',
  fightTrigger: '经常争吵原因',
  whoBrokeUp: '谁提出分手',
  breakupDays: '分手多久',
  actions: '已做挽回行为',
  contactStatus: '联系状态',
};

const VAGUE_ANSWER_PATTERN = /不知道|不清楚|不确定|说不清|说不上来|没印象|不记得|忘了|各种原因|很多原因/;
const EXPLICIT_TIME_PATTERN = /(?:\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百半]+)\s*(?:年|个?(?:多|半)?月|周|星期|天)/;
const CONTACT_STATUSES: ContactStatus[] = ['normal', 'wechat_blocked', 'wechat_deleted', 'phone_blocked'];
export const WHO_BROKE_UP_STANDARD_VALUES = ['客户提出', '前任提出', '双方共同决定'] as const;

const AMBIGUOUS_WHO_BROKE_UP_PATTERN = /不知道|不清楚|不确定|说不清|说不上来|没印象|不记得|记不清|忘了|好像|可能|大概|似乎/;
const LEGACY_GENDER_WHO_BROKE_UP_PATTERN = /^(?:男方|女方)(?:提的|提出|提出的分手|主动提出|主动提的)$/;

export function normalizeWhoBrokeUp(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const original = value.trim();
  if (!original) return null;
  const compact = original.replace(/[\s，。！？、；：,.!?;:]/g, '');
  if (AMBIGUOUS_WHO_BROKE_UP_PATTERN.test(compact)) return null;
  if (WHO_BROKE_UP_STANDARD_VALUES.includes(compact as (typeof WHO_BROKE_UP_STANDARD_VALUES)[number])) {
    return compact;
  }
  if (
    /和平分手|双方(?:共同)?(?:商量|协商|决定)|两个人(?:商量|协商|共同决定)|我们(?:两个|俩)?(?:商量|协商).*(?:分开|分手)|一起决定(?:分开|分手)/.test(compact)
  ) return '双方共同决定';
  if (/(?:我|本人|自己|客户|咨询者)(?:这边)?(?:主动)?(?:提的|提出|提出的分手|提了分手)/.test(compact)) {
    return '客户提出';
  }
  if (/(?:他|她|对方|前任)(?:那边)?(?:主动)?(?:提的|提出|提出的分手|提了分手)/.test(compact)) {
    return '前任提出';
  }
  // 旧值无法脱离客户性别确定相对视角，保留原文而不错误换算。
  if (LEGACY_GENDER_WHO_BROKE_UP_PATTERN.test(compact)) return original;
  return null;
}

function parseChineseAge(value: string): number | null {
  const digits: Record<string, number> = {
    零: 0,
    〇: 0,
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  };
  if (value === '一百') return 100;
  if (value.includes('十')) {
    const [tensText, unitsText] = value.split('十');
    const tens = tensText ? digits[tensText] : 1;
    const units = unitsText ? digits[unitsText] : 0;
    return tens === undefined || units === undefined ? null : tens * 10 + units;
  }
  const parsed = Number([...value].map((item) => digits[item]).join(''));
  return Number.isFinite(parsed) ? parsed : null;
}

function hasValidAgeInformation(value: string): boolean {
  const numericAges = (value.match(/\d{1,3}/g) ?? [])
    .map(Number)
    .filter((age) => age >= 14 && age <= 100);
  const chineseAges = (value.match(/[零〇一二两三四五六七八九十百]{2,3}/g) ?? [])
    .map(parseChineseAge)
    .filter((age): age is number => age !== null && age >= 14 && age <= 100);
  return numericAges.length + chineseAges.length >= 2;
}

export function isValidEightQuestionCandidate(
  field: keyof CaseData,
  value: unknown
): boolean {
  if (typeof value !== 'string') return false;
  const normalized = value.trim();
  if (!normalized) return false;

  switch (field) {
    case 'age':
      return hasValidAgeInformation(normalized);
    case 'duration':
      return EXPLICIT_TIME_PATTERN.test(normalized);
    case 'breakupReason':
      return normalized.length >= 4 && !VAGUE_ANSWER_PATTERN.test(normalized);
    case 'fightTrigger':
      return normalized.length >= 4
        && !VAGUE_ANSWER_PATTERN.test(normalized)
        && /吵|争执|冲突|冷战|回消息|回复|查手机|家务|花钱|经济|父母|前任|异性|控制|喝酒|游戏|工作|约会|失信|隐瞒|沟通/.test(normalized);
    case 'whoBrokeUp':
      return normalizeWhoBrokeUp(normalized) !== null;
    case 'breakupDays':
      return EXPLICIT_TIME_PATTERN.test(normalized)
        || /刚刚?分手|今天|昨天|前天|上周|上个月|去年/.test(normalized);
    case 'actions':
      return /没做|没有做|什么都没做|未联系|联系|发消息|打电话|道歉|解释|挽留|求复合|纠缠|断联|冷静|写信|写小作文|送礼|送花|红包|转账|见面|去找|找朋友|保证/.test(normalized);
    case 'contactStatus':
      return CONTACT_STATUSES.includes(normalized as ContactStatus);
    default:
      return false;
  }
}

function normalizeCandidateFragment(value: string): string {
  return value.replace(/[\s，。！？、；：,.!?;:]/g, '').toLowerCase();
}

export function mergeAiEightQuestionCandidateValue(
  field: keyof CaseData,
  currentValue: string | undefined,
  incomingValue: string
): string {
  const incoming = incomingValue.trim();
  const current = currentValue?.trim() ?? '';
  if (!current || field !== 'age') return incoming;

  const normalizedCurrent = normalizeCandidateFragment(current);
  const normalizedIncoming = normalizeCandidateFragment(incoming);
  if (!normalizedIncoming || normalizedCurrent === normalizedIncoming) return current;
  if (normalizedIncoming.includes(normalizedCurrent)) return incoming;
  if (normalizedCurrent.includes(normalizedIncoming)) return current;
  if (isValidEightQuestionCandidate(field, incoming)) return incoming;
  if (isValidEightQuestionCandidate(field, current)) return current;
  return `${current}，${incoming}`;
}

export function getNextConversationQuestionField(
  state: EightQuestionState
): keyof CaseData | null {
  return CASE_FIELD_KEYS.find((field) => {
    if (state.fields[field] === 'confirmed') return false;
    const candidate = state.candidates[field];
    if (!candidate) return true;
    if (candidate.clarity === 'ambiguous') return true;
    return !isValidEightQuestionCandidate(field, candidate.value);
  }) ?? null;
}

export function getNextUnconfirmedField(
  fields: EightQuestionState['fields']
): keyof CaseData | null {
  return CASE_FIELD_KEYS.find((key) => fields[key] !== 'confirmed') ?? null;
}

export const getCurrentConversationQuestionField = getNextConversationQuestionField;
export const getCurrentQuestionField = getNextUnconfirmedField;

export function getNextQuestionField(
  fields: EightQuestionState['fields'],
  currentField: keyof CaseData | null
): keyof CaseData | null {
  if (currentField === null) return null;
  const currentIndex = CASE_FIELD_KEYS.indexOf(currentField);
  if (currentIndex < 0) return null;
  return CASE_FIELD_KEYS
    .slice(currentIndex + 1)
    .find((field) => fields[field] !== 'confirmed') ?? null;
}

export function applyAiEightQuestionConversationProgress(
  current: EightQuestionState,
  progress: EightQuestionConversationProgressState,
  suggestions: Partial<CaseData>,
  answeredField: keyof CaseData | null,
  updatedAt = Date.now()
): {
  eightQuestionState: EightQuestionState;
  conversationProgress: EightQuestionConversationProgressState;
} {
  const eightQuestionState = applyAiEightQuestionCandidates(current, suggestions, updatedAt);
  const conversationProgress = calculateAiEightQuestionConversationProgress(
    current,
    eightQuestionState,
    progress,
    answeredField,
    updatedAt
  );
  return {
    eightQuestionState: alignEightQuestionConversationPosition(eightQuestionState, conversationProgress),
    conversationProgress,
  };
}

export function calculateAiEightQuestionConversationProgress(
  current: EightQuestionState,
  eightQuestionState: EightQuestionState,
  progress: EightQuestionConversationProgressState,
  answeredField: keyof CaseData | null,
  updatedAt = Date.now()
): EightQuestionConversationProgressState {
  const candidate = answeredField ? eightQuestionState.candidates[answeredField] : undefined;
  const answeredPendingField = answeredField
    && current.fields[answeredField] !== 'confirmed'
    && candidate?.clarity === 'clear'
    && isValidEightQuestionCandidate(answeredField, candidate.value)
    ? answeredField
    : progress.answeredPendingField;
  const suggestedNextQuestionField = getNextConversationQuestionField(eightQuestionState);
  if (
    answeredPendingField === progress.answeredPendingField
    && suggestedNextQuestionField === progress.suggestedNextQuestionField
  ) return progress;
  return {
    answeredPendingField,
    suggestedNextQuestionField,
    updatedAt,
  };
}

export function alignEightQuestionConversationPosition(
  state: EightQuestionState,
  progress: EightQuestionConversationProgressState
): EightQuestionState {
  if (progress.updatedAt === null) return state;
  if (
    progress.suggestedNextQuestionField
    && state.fields[progress.suggestedNextQuestionField] !== 'confirmed'
  ) {
    return { ...state, currentQuestionField: progress.suggestedNextQuestionField };
  }
  if (progress.answeredPendingField && progress.suggestedNextQuestionField === null) {
    return { ...state, currentQuestionField: null };
  }
  return state;
}

export function migrateEightQuestionConversationProgress(
  value: unknown
): EightQuestionConversationProgressState {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS };
  }
  const stored = value as Partial<EightQuestionConversationProgressState>;
  const validField = (field: unknown): field is keyof CaseData => (
    typeof field === 'string' && CASE_FIELD_KEYS.includes(field as keyof CaseData)
  );
  return {
    answeredPendingField: validField(stored.answeredPendingField) ? stored.answeredPendingField : null,
    suggestedNextQuestionField: validField(stored.suggestedNextQuestionField) ? stored.suggestedNextQuestionField : null,
    updatedAt: typeof stored.updatedAt === 'number' ? stored.updatedAt : null,
  };
}

export function applyAiEightQuestionCandidates(
  current: EightQuestionState,
  suggestions: Partial<CaseData>,
  createdAt = Date.now(),
  updates: Array<{
    field: keyof CaseData;
    clarity: 'clear' | 'ambiguous';
    source: 'current_messages' | 'history_backfill';
    evidenceMessageIds: string[];
  }> = []
): EightQuestionState {
  const fields = { ...current.fields };
  const candidates = { ...current.candidates };
  const updateMetadata = new Map(updates.map((update) => [update.field, update]));

  for (const field of CASE_FIELD_KEYS) {
    const value = suggestions[field];
    if (value === undefined || value === null || String(value).trim() === '') continue;
    if (fields[field] === 'confirmed') continue;
    const incomingValue = field === 'whoBrokeUp'
      ? normalizeWhoBrokeUp(String(value)) ?? String(value)
      : String(value);
    const mergedValue = mergeAiEightQuestionCandidateValue(
      field,
      candidates[field]?.value,
      incomingValue
    );
    fields[field] = 'candidate';
    const metadata = updateMetadata.get(field);
    candidates[field] = {
      field,
      value: mergedValue,
      source: 'AI',
      clarity: metadata?.clarity
        ?? (isValidEightQuestionCandidate(field, mergedValue) ? 'clear' : 'ambiguous'),
      extractionSource: metadata?.source ?? 'current_messages',
      evidenceMessageIds: metadata?.evidenceMessageIds ?? [],
      createdAt,
    };
  }

  return {
    fields,
    currentQuestionField: getNextConversationQuestionField({
      fields,
      currentQuestionField: current.currentQuestionField,
      candidates,
      confirmations: current.confirmations,
    }),
    candidates,
    confirmations: current.confirmations,
  };
}

export function updateAiEightQuestionCandidate(
  current: EightQuestionState,
  field: keyof CaseData,
  value: string,
  updatedAt = Date.now()
): EightQuestionState {
  const candidate = current.candidates[field];
  const trimmed = value.trim();
  const normalized = field === 'whoBrokeUp'
    ? normalizeWhoBrokeUp(trimmed) ?? trimmed
    : trimmed;
  if (
    current.fields[field] === 'confirmed'
    || !candidate
    || candidate.source !== 'AI'
    || !normalized
  ) return current;

  const fields = { ...current.fields, [field]: 'candidate' as const };
  const candidates = {
    ...current.candidates,
    [field]: {
      ...candidate,
      field,
      value: normalized,
      source: 'AI' as const,
      clarity: isValidEightQuestionCandidate(field, normalized) ? 'clear' as const : 'ambiguous' as const,
      createdAt: updatedAt,
    },
  };
  return {
    ...current,
    fields,
    candidates,
    currentQuestionField: getNextConversationQuestionField({
      ...current,
      fields,
      candidates,
    }),
  };
}

export function rejectAiEightQuestionCandidate(
  current: EightQuestionState,
  field: keyof CaseData
): EightQuestionState {
  if (current.fields[field] === 'confirmed' || !current.candidates[field]) return current;
  const candidates = { ...current.candidates };
  delete candidates[field];
  return {
    ...current,
    fields: { ...current.fields, [field]: 'empty' },
    candidates,
    currentQuestionField: field,
  };
}

export function applyManualEightQuestionConfirmation(
  current: EightQuestionState,
  patch: Partial<CaseData>,
  confirmedAt = Date.now()
): EightQuestionState {
  const fields = { ...current.fields };
  const candidates = { ...current.candidates };
  const confirmations = { ...current.confirmations };

  for (const field of CASE_FIELD_KEYS) {
    if (!(field in patch)) continue;
    const value = patch[field];
    const normalized = value === undefined || value === null ? '' : String(value).trim();
    if (!normalized) {
      fields[field] = current.candidates[field] ? 'candidate' : 'empty';
      delete confirmations[field];
      continue;
    }
    fields[field] = 'confirmed';
    delete candidates[field];
    confirmations[field] = {
      field,
      value: normalized,
      source: 'manual',
      confirmedBy: 'manual',
      candidateCreatedAt: current.candidates[field]?.createdAt ?? null,
      confirmedAt,
    };
  }

  return {
    ...current,
    fields,
    currentQuestionField: getNextConversationQuestionField({
      ...current,
      fields,
      candidates,
    }),
    candidates,
    confirmations,
  };
}

export function confirmEightQuestionCandidate(
  current: EightQuestionState,
  caseData: CaseData,
  sources: CaseFieldSources,
  field: keyof CaseData,
  confirmedAt = Date.now()
): { eightQuestionState: EightQuestionState; caseData: CaseData; caseFieldSources: CaseFieldSources } | null {
  const candidate = current.candidates[field];
  if (!candidate || candidate.field !== field || candidate.source !== 'AI' || !candidate.value.trim()) return null;
  if (current.fields[field] === 'confirmed' || sources[field] === 'manual') return null;
  if (field === 'contactStatus' && !['normal', 'wechat_blocked', 'wechat_deleted', 'phone_blocked'].includes(candidate.value)) return null;

  const fields = { ...current.fields, [field]: 'confirmed' as const };
  const candidates = { ...current.candidates };
  delete candidates[field];
  const confirmations = {
    ...current.confirmations,
    [field]: {
      field,
      value: candidate.value,
      source: 'AI' as const,
      confirmedBy: 'manual' as const,
      candidateCreatedAt: candidate.createdAt,
      confirmedAt,
    },
  };
  const nextCaseData = { ...caseData };
  (nextCaseData as Record<keyof CaseData, CaseData[keyof CaseData]>)[field] = candidate.value as CaseData[keyof CaseData];

  return {
    eightQuestionState: {
      ...current,
      fields,
      currentQuestionField: getNextConversationQuestionField({
        ...current,
        fields,
        candidates,
      }),
      candidates,
      confirmations,
    },
    caseData: nextCaseData,
    caseFieldSources: { ...sources, [field]: 'chat-ai' },
  };
}

export function migrateEightQuestionState(
  value: unknown,
  data: CaseData,
  sources: CaseFieldSources,
  storedSources?: Partial<CaseFieldSources>
): EightQuestionState {
  const sourceState = value && typeof value === 'object'
    ? value as Partial<EightQuestionState>
    : undefined;
  const sourceFields = sourceState?.fields && typeof sourceState.fields === 'object'
    ? sourceState.fields as Partial<Record<keyof CaseData, EightQuestionFieldStatus>>
    : undefined;
  const allowedStatuses: EightQuestionFieldStatus[] = ['empty', 'candidate', 'confirmed'];
  const fields = { ...DEFAULT_EIGHT_QUESTION_STATE.fields };
  const candidates = { ...DEFAULT_EIGHT_QUESTION_STATE.candidates };
  const confirmations = { ...DEFAULT_EIGHT_QUESTION_STATE.confirmations };

  for (const key of CASE_FIELD_KEYS) {
    const storedStatus = sourceFields?.[key];
    if (storedStatus && allowedStatuses.includes(storedStatus)) {
      fields[key] = storedStatus;
      continue;
    }

    const hasStoredSource = storedSources?.[key] !== undefined;
    const hasValue = key === 'contactStatus'
      ? sources[key] !== 'empty' && (hasStoredSource || data[key] !== 'normal')
      : String(data[key] ?? '').trim().length > 0;
    if (!hasValue) {
      fields[key] = 'empty';
    } else if (sources[key] === 'manual' && hasStoredSource) {
      fields[key] = 'confirmed';
    } else {
      fields[key] = 'candidate';
    }
  }

  if (sourceState?.candidates && typeof sourceState.candidates === 'object') {
    for (const field of CASE_FIELD_KEYS) {
      if (fields[field] === 'confirmed') continue;
      const candidate = sourceState.candidates[field];
      if (!candidate || typeof candidate !== 'object') continue;
      if (candidate.field !== field || candidate.source !== 'AI' || typeof candidate.value !== 'string' || !candidate.value.trim()) continue;
      const migratedValue = field === 'whoBrokeUp'
        ? normalizeWhoBrokeUp(candidate.value) ?? candidate.value.trim()
        : candidate.value.trim();
      candidates[field] = {
        field,
        value: migratedValue,
        source: 'AI',
        clarity: candidate.clarity === 'ambiguous'
          ? 'ambiguous'
          : isValidEightQuestionCandidate(field, migratedValue) ? 'clear' : 'ambiguous',
        extractionSource: candidate.extractionSource === 'history_backfill'
          ? 'history_backfill'
          : 'current_messages',
        evidenceMessageIds: Array.isArray(candidate.evidenceMessageIds)
          ? candidate.evidenceMessageIds.filter((id): id is string => typeof id === 'string')
          : [],
        createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : 0,
      };
    }
  }

  if (sourceState?.confirmations && typeof sourceState.confirmations === 'object') {
    for (const field of CASE_FIELD_KEYS) {
      const confirmation = sourceState.confirmations[field];
      if (!confirmation || typeof confirmation !== 'object') continue;
      if (
        confirmation.field !== field
        || (confirmation.source !== 'AI' && confirmation.source !== 'manual')
        || confirmation.confirmedBy !== 'manual'
        || typeof confirmation.value !== 'string'
        || !confirmation.value.trim()
      ) continue;
      confirmations[field] = {
        field,
        value: confirmation.value.trim(),
        source: confirmation.source,
        confirmedBy: 'manual',
        candidateCreatedAt: typeof confirmation.candidateCreatedAt === 'number' ? confirmation.candidateCreatedAt : null,
        confirmedAt: typeof confirmation.confirmedAt === 'number' ? confirmation.confirmedAt : 0,
      };
    }
  }

  return {
    fields,
    currentQuestionField: getNextConversationQuestionField({
      fields,
      currentQuestionField: null,
      candidates,
      confirmations,
    }),
    candidates,
    confirmations,
  };
}

export function migrateCaseData(
  caseData?: Partial<CaseData>,
  legacy?: Partial<WeChatInputs>
): CaseData {
  const storedWhoBrokeUp = caseData?.whoBrokeUp ?? legacy?.whoBrokeUp ?? '';
  return {
    age: caseData?.age ?? legacy?.age ?? '',
    duration: caseData?.duration ?? legacy?.duration ?? '',
    breakupReason: caseData?.breakupReason ?? legacy?.breakupReason ?? '',
    fightTrigger: caseData?.fightTrigger ?? legacy?.fightTrigger ?? '',
    whoBrokeUp: normalizeWhoBrokeUp(storedWhoBrokeUp) ?? storedWhoBrokeUp,
    breakupDays: caseData?.breakupDays ?? legacy?.breakupDays ?? '',
    actions: caseData?.actions ?? legacy?.actions ?? '',
    contactStatus: (caseData?.contactStatus ?? legacy?.contactStatus ?? 'normal') as ContactStatus,
  };
}

export function migrateFieldSources(
  sources: Partial<CaseFieldSources> | undefined,
  data: CaseData
): CaseFieldSources {
  const next = { ...DEFAULT_CASE_FIELD_SOURCES, ...sources };
  for (const key of CASE_FIELD_KEYS) {
    if (!sources?.[key]) {
      next[key] = key === 'contactStatus' || data[key] ? 'manual' : 'empty';
    }
  }
  return next;
}

export function emptyCaseData(): CaseData {
  return { ...DEFAULT_CASE_DATA };
}
