import { AppContext } from './state';
import { generateContent } from './ai';
import {
  buildWeChatPersonalityPrompt,
  buildWeChatDiagnosisPrompt,
  buildWeChatHookScriptPrompt,
  buildWeChatDefensePrompt,
  buildPhoneDiagnosisPrompt,
  buildPhoneRhythmPrompt,
  buildPhoneObjectionPrompt,
  buildTutorFrameworkPrompt,
  buildTutorAnalysisPrompt,
  buildTutorGroupScriptPrompt,
  buildTutorSevenDayPrompt,
  buildTutorProxyRepliesPrompt,
  buildTutorEmergencyPrompt,
  buildUpgradeValueScriptPrompt,
  buildUpgradeCrisisPrompt,
} from './prompts';
import { AppState } from './types';
import { toPromptState } from './case/casePromptAdapter';

export type StageId = 'wechat' | 'phone' | 'tutor' | 'upgrade';

export interface StageStatus {
  id: StageId;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  error?: string;
}

export interface FullLifecycleCallbacks {
  onStageUpdate: (stages: StageStatus[]) => void;
  signal?: AbortSignal;
}

type WeChatKey = 'personalityAnalysis' | 'diagnosis' | 'hookScript' | 'defenseScript';
type PhoneKey = 'deepDiagnosis' | 'salesRhythm' | 'objectionA' | 'objectionB' | 'objectionC' | 'objectionD' | 'objectionE';
type TutorKey = 'coreFramework' | 'deepAnalysis' | 'groupScript' | 'sevenDayPlan' | 'proxyReplies';
type UpgradeKey = 'valueScript' | 'crisisScript';

interface CardDef<K extends string> {
  key: K;
  build: (s: AppState) => string;
  temp: number;
}

const WECHAT_CARDS: CardDef<WeChatKey>[] = [
  { key: 'personalityAnalysis', build: buildWeChatPersonalityPrompt, temp: 0.85 },
  { key: 'diagnosis', build: buildWeChatDiagnosisPrompt, temp: 0.85 },
  { key: 'hookScript', build: buildWeChatHookScriptPrompt, temp: 0.9 },
  { key: 'defenseScript', build: buildWeChatDefensePrompt, temp: 0.85 },
];

const PHONE_CARDS: CardDef<PhoneKey>[] = [
  { key: 'deepDiagnosis', build: buildPhoneDiagnosisPrompt, temp: 0.85 },
  { key: 'salesRhythm', build: buildPhoneRhythmPrompt, temp: 0.9 },
  { key: 'objectionA', build: (s) => buildPhoneObjectionPrompt(s, 'A'), temp: 0.88 },
  { key: 'objectionB', build: (s) => buildPhoneObjectionPrompt(s, 'B'), temp: 0.88 },
  { key: 'objectionC', build: (s) => buildPhoneObjectionPrompt(s, 'C'), temp: 0.88 },
  { key: 'objectionD', build: (s) => buildPhoneObjectionPrompt(s, 'D'), temp: 0.88 },
  { key: 'objectionE', build: (s) => buildPhoneObjectionPrompt(s, 'E'), temp: 0.88 },
];

const TUTOR_CARDS: CardDef<TutorKey>[] = [
  { key: 'coreFramework', build: buildTutorFrameworkPrompt, temp: 0.9 },
  { key: 'deepAnalysis', build: buildTutorAnalysisPrompt, temp: 0.85 },
  { key: 'groupScript', build: buildTutorGroupScriptPrompt, temp: 0.88 },
  { key: 'sevenDayPlan', build: buildTutorSevenDayPrompt, temp: 0.88 },
  { key: 'proxyReplies', build: buildTutorProxyRepliesPrompt, temp: 0.92 },
];

const UPGRADE_CARDS: CardDef<UpgradeKey>[] = [
  { key: 'valueScript', build: buildUpgradeValueScriptPrompt, temp: 0.88 },
  { key: 'crisisScript', build: buildUpgradeCrisisPrompt, temp: 0.9 },
];

async function runCards<K extends string>(
  cards: CardDef<K>[],
  state: AppState,
  onChunk: (key: K, chunk: string) => void,
  signal?: AbortSignal
): Promise<void> {
  await Promise.all(
    cards.map(async (c) => {
      const prompt = c.build(state);
      await generateContent(prompt, c.temp, (chunk) => onChunk(c.key, chunk), signal);
    })
  );
}

// ---------- Per-tab generation ----------

export async function generateWeChat(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setWeChatOutputs } = ctx;
  setWeChatOutputs({ personalityAnalysis: '', diagnosis: '', hookScript: '', defenseScript: '' });
  await runCards(WECHAT_CARDS, toPromptState(state), (key, chunk) => {
    setWeChatOutputs((prev) => ({ ...prev, [key]: prev[key] + chunk }));
  }, signal);
}

export async function generatePhone(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setPhoneOutputs } = ctx;
  setPhoneOutputs({
    deepDiagnosis: '', salesRhythm: '',
    objectionA: '', objectionB: '', objectionC: '', objectionD: '', objectionE: '',
  });
  await runCards(PHONE_CARDS, toPromptState(state), (key, chunk) => {
    setPhoneOutputs((prev) => ({ ...prev, [key]: prev[key] + chunk }));
  }, signal);
}

export async function generateTutor(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setTutorOutputs } = ctx;
  setTutorOutputs({
    coreFramework: '', deepAnalysis: '', groupScript: '', sevenDayPlan: '', proxyReplies: '', emergencyScript: '',
  });
  await runCards(TUTOR_CARDS, toPromptState(state), (key, chunk) => {
    setTutorOutputs((prev) => ({ ...prev, [key]: prev[key] + chunk }));
  }, signal);
}

export async function generateTutorEmergency(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setTutorOutputs } = ctx;
  setTutorOutputs((prev) => ({ ...prev, emergencyScript: '' }));
  try {
    await generateContent(
      buildTutorEmergencyPrompt(toPromptState(state)),
      0.9,
      (chunk) => {
        setTutorOutputs((prev) => ({ ...prev, emergencyScript: prev.emergencyScript + chunk }));
      },
      signal
    );
  } catch {
    // handled by caller
  }
}

export async function generateUpgrade(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setUpgradeOutputs } = ctx;
  setUpgradeOutputs({ valueScript: '', crisisScript: '' });
  await runCards(UPGRADE_CARDS, toPromptState(state), (key, chunk) => {
    setUpgradeOutputs((prev) => ({ ...prev, [key]: prev[key] + chunk }));
  }, signal);
}

// ---------- Full lifecycle ----------

export const STAGE_LABELS: Record<StageId, string> = {
  wechat: '微信诊断',
  phone: '电话攻坚',
  tutor: '导师交付',
  upgrade: '升级套餐',
};

export async function generateFullLifecycle(
  ctx: AppContext,
  callbacks: FullLifecycleCallbacks
): Promise<void> {
  const stages: StageStatus[] = [
    { id: 'wechat', label: STAGE_LABELS.wechat, status: 'pending' },
    { id: 'phone', label: STAGE_LABELS.phone, status: 'pending' },
    { id: 'tutor', label: STAGE_LABELS.tutor, status: 'pending' },
    { id: 'upgrade', label: STAGE_LABELS.upgrade, status: 'pending' },
  ];
  const emit = () => callbacks.onStageUpdate([...stages]);

  const setStage = (id: StageId, status: StageStatus['status'], error?: string) => {
    const idx = stages.findIndex((s) => s.id === id);
    if (idx >= 0) {
      stages[idx] = { ...stages[idx], status, error };
      emit();
    }
  };

  emit();

  setStage('wechat', 'running');
  try {
    await generateWeChat(ctx, callbacks.signal);
    setStage('wechat', 'done');
  } catch (e) {
    setStage('wechat', 'error', e instanceof Error ? e.message : String(e));
    emit();
    return;
  }

  for (const stageId of ['phone', 'tutor', 'upgrade'] as StageId[]) {
    setStage(stageId, 'running');
    try {
      if (stageId === 'phone') await generatePhone(ctx, callbacks.signal);
      else if (stageId === 'tutor') await generateTutor(ctx, callbacks.signal);
      else await generateUpgrade(ctx, callbacks.signal);
      setStage(stageId, 'done');
    } catch (e) {
      setStage(stageId, 'error', e instanceof Error ? e.message : String(e));
    }
  }
}
