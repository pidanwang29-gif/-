import {
  CaseData,
  CaseFieldSources,
  ContactStatus,
  DEFAULT_CASE_DATA,
  DEFAULT_CASE_FIELD_SOURCES,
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

export function migrateCaseData(
  caseData?: Partial<CaseData>,
  legacy?: Partial<WeChatInputs>
): CaseData {
  return {
    age: caseData?.age ?? legacy?.age ?? '',
    duration: caseData?.duration ?? legacy?.duration ?? '',
    breakupReason: caseData?.breakupReason ?? legacy?.breakupReason ?? '',
    fightTrigger: caseData?.fightTrigger ?? legacy?.fightTrigger ?? '',
    whoBrokeUp: caseData?.whoBrokeUp ?? legacy?.whoBrokeUp ?? '',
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
