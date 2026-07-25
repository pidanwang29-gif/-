import { AppContext } from './state';
import { generateContent } from './ai';
import {
  buildPhoneDiagnosisPrompt,
  buildPhoneRhythmPrompt,
  buildPhoneObjectionPrompt,
  buildTutorEmergencyPrompt,
  buildUpgradeValueScriptPrompt,
  buildUpgradeCrisisPrompt,
} from './prompts';
import { AppState, StrategyReevaluationRequest, TacticalPlan } from './types';
import { toPromptState } from './case/casePromptAdapter';
import { buildPhoneIntelligencePatch } from './customer/phoneIntelligence';
import { mapTacticalPlanToCurrentTutorStrategy } from './tutor/tutorStrategyAnalysis';
import { generateTutorDecisionPipeline, TutorDecisionPipelineResult } from './tutor/tutorDecisionPipeline';

export type StageId = 'phone' | 'tutor' | 'upgrade';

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

type PhoneKey = 'deepDiagnosis' | 'salesRhythm' | 'objectionA' | 'objectionB' | 'objectionC' | 'objectionD' | 'objectionE';
type UpgradeKey = 'valueScript' | 'crisisScript';

interface CardDef<K extends string> {
  key: K;
  build: (s: AppState, pipeline?: TutorDecisionPipelineResult) => string;
  temp: number;
}

const PHONE_CARDS: CardDef<PhoneKey>[] = [
  { key: 'deepDiagnosis', build: buildPhoneDiagnosisPrompt, temp: 0.85 },
  { key: 'salesRhythm', build: buildPhoneRhythmPrompt, temp: 0.9 },
  { key: 'objectionA', build: (s) => buildPhoneObjectionPrompt(s, 'A'), temp: 0.88 },
  { key: 'objectionB', build: (s) => buildPhoneObjectionPrompt(s, 'B'), temp: 0.88 },
  { key: 'objectionC', build: (s) => buildPhoneObjectionPrompt(s, 'C'), temp: 0.88 },
  { key: 'objectionD', build: (s) => buildPhoneObjectionPrompt(s, 'D'), temp: 0.88 },
  { key: 'objectionE', build: (s) => buildPhoneObjectionPrompt(s, 'E'), temp: 0.88 },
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

export async function generatePhone(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setPhoneOutputs, setCustomerIntelligence } = ctx;
  const generated: AppState['phoneOutputs'] = {
    deepDiagnosis: '', salesRhythm: '',
    objectionA: '', objectionB: '', objectionC: '', objectionD: '', objectionE: '',
  };
  setPhoneOutputs({
    deepDiagnosis: '', salesRhythm: '',
    objectionA: '', objectionB: '', objectionC: '', objectionD: '', objectionE: '',
  });
  await runCards(PHONE_CARDS, toPromptState(state), (key, chunk) => {
    generated[key] += chunk;
    setPhoneOutputs((prev) => ({ ...prev, [key]: prev[key] + chunk }));
  }, signal);
  try {
    setCustomerIntelligence((current) =>
      buildPhoneIntelligencePatch(current, state.caseData, state.phoneInputs, generated)
    );
  } catch {
    // Customer intelligence is an isolated secondary update. Phone output remains valid.
  }
}

export async function generateTutor(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setTacticalPlan, setCurrentTutorStrategy } = ctx;
  const promptState = toPromptState(state);
  const pipeline = await generateTutorDecisionPipeline(promptState, signal);
  setTacticalPlan(pipeline.tacticalPlan);
  setCurrentTutorStrategy(mapTacticalPlanToCurrentTutorStrategy(promptState, pipeline.tacticalPlan));
}

export async function reevaluateTutorStrategy(
  ctx: AppContext,
  request: StrategyReevaluationRequest,
  signal?: AbortSignal,
): Promise<TacticalPlan> {
  const promptState = toPromptState(ctx.state);
  const pipeline = await generateTutorDecisionPipeline(promptState, signal, request);
  ctx.setTacticalPlan(pipeline.tacticalPlan);
  ctx.setCurrentTutorStrategy(mapTacticalPlanToCurrentTutorStrategy(promptState, pipeline.tacticalPlan));
  return pipeline.tacticalPlan;
}

export async function generateTutorEmergency(ctx: AppContext, signal?: AbortSignal): Promise<void> {
  const { state, setTutorOutputs } = ctx;
  let emergencyScript = '';
  let generatedSuccessfully = false;
  setTutorOutputs((prev) => ({ ...prev, emergencyScript: '' }));
  try {
    await generateContent(
      buildTutorEmergencyPrompt(toPromptState(state)),
      0.9,
      (chunk) => {
        emergencyScript += chunk;
        setTutorOutputs((prev) => ({ ...prev, emergencyScript: prev.emergencyScript + chunk }));
      },
      signal
    );
    generatedSuccessfully = true;
  } catch {
    // handled by caller
  }
  if (!generatedSuccessfully) return;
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
  phone: '电话攻坚',
  tutor: '导师交付',
  upgrade: '升级套餐',
};

export async function generateFullLifecycle(
  ctx: AppContext,
  callbacks: FullLifecycleCallbacks
): Promise<void> {
  const stages: StageStatus[] = [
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
