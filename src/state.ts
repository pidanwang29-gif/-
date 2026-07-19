import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  DEFAULT_STATE,
  WeChatInputs,
  WeChatOutputs,
  PhoneInputs,
  PhoneOutputs,
  TutorInputs,
  TutorOutputs,
  UpgradeInputs,
  UpgradeOutputs,
  CaseData,
  CaseState,
  DecisionState,
  CaseWorkspace,
  CaseFieldSource,
  DEFAULT_CASE_WORKSPACE,
  DEFAULT_CASE_STATE,
  DEFAULT_DECISION_STATE,
} from './types';
import { CASE_FIELD_KEYS, migrateCaseData, migrateFieldSources } from './case/CaseData';
import { updateProfileState } from './profiles';

const STORAGE_KEY = 'loveengine_state_v1';

function migrateCaseState(value?: Partial<CaseState>): CaseState {
  const completion = Number(value?.stageCompletion);
  return {
    ...DEFAULT_CASE_STATE,
    ...value,
    stageCompletion: Number.isFinite(completion) ? Math.min(100, Math.max(0, Math.round(completion))) : 0,
    collectedInformation: {
      ...DEFAULT_CASE_STATE.collectedInformation,
      ...value?.collectedInformation,
    },
    updatedAt: typeof value?.updatedAt === 'number' ? value.updatedAt : null,
    lastAnalyzedMessageAt: typeof value?.lastAnalyzedMessageAt === 'number' ? value.lastAnalyzedMessageAt : null,
    lastAnalyzedTranscriptHash: typeof value?.lastAnalyzedTranscriptHash === 'string' ? value.lastAnalyzedTranscriptHash : '',
  };
}

function migrateDecisionState(value?: Partial<DecisionState>): DecisionState {
  return {
    ...DEFAULT_DECISION_STATE,
    ...value,
    updatedAt: typeof value?.updatedAt === 'number' ? value.updatedAt : null,
    lastAnalyzedMessageAt: typeof value?.lastAnalyzedMessageAt === 'number' ? value.lastAnalyzedMessageAt : null,
    lastAnalyzedTranscriptHash: typeof value?.lastAnalyzedTranscriptHash === 'string' ? value.lastAnalyzedTranscriptHash : '',
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const caseData = migrateCaseData(parsed.caseData, parsed.wechatInputs);
    return {
      version: 2,
      activeProfileId: typeof parsed.activeProfileId === 'string' ? parsed.activeProfileId : null,
      caseData,
      caseState: migrateCaseState(parsed.caseState),
      decisionState: migrateDecisionState(parsed.decisionState),
      caseFieldSources: migrateFieldSources(parsed.caseFieldSources, caseData),
      caseWorkspace: {
        ...DEFAULT_CASE_WORKSPACE,
        ...parsed.caseWorkspace,
        essay: parsed.caseWorkspace?.essay ?? parsed.wechatInputs?.details ?? '',
      },
      wechatInputs: { ...DEFAULT_STATE.wechatInputs, ...parsed.wechatInputs },
      wechatOutputs: { ...DEFAULT_STATE.wechatOutputs, ...parsed.wechatOutputs },
      phoneInputs: { ...DEFAULT_STATE.phoneInputs, ...parsed.phoneInputs },
      phoneOutputs: { ...DEFAULT_STATE.phoneOutputs, ...parsed.phoneOutputs },
      tutorInputs: { ...DEFAULT_STATE.tutorInputs, ...parsed.tutorInputs },
      tutorOutputs: { ...DEFAULT_STATE.tutorOutputs, ...parsed.tutorOutputs },
      upgradeInputs: { ...DEFAULT_STATE.upgradeInputs, ...parsed.upgradeInputs },
      upgradeOutputs: { ...DEFAULT_STATE.upgradeOutputs, ...parsed.upgradeOutputs },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

type Patch<T> = Partial<T> | ((prev: T) => Partial<T>);

function applyPatch<T>(prev: T, patch: Patch<T>): T {
  const p = typeof patch === 'function' ? patch(prev) : patch;
  return { ...prev, ...p };
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (state.activeProfileId) updateProfileState(state.activeProfileId, state);
    } catch {
      // storage full or unavailable — ignore silently
    }
  }, [state]);

  const setWeChatInputs = useCallback((patch: Patch<WeChatInputs>) => {
    setState((s) => ({ ...s, wechatInputs: applyPatch(s.wechatInputs, patch) }));
  }, []);

  const setCaseData = useCallback((patch: Partial<CaseData>, source: CaseFieldSource = 'manual') => {
    setState((s) => {
      const caseData = { ...s.caseData, ...patch };
      const caseFieldSources = { ...s.caseFieldSources };
      for (const key of CASE_FIELD_KEYS) {
        if (key in patch) caseFieldSources[key] = source;
      }
      return { ...s, caseData, caseFieldSources };
    });
  }, []);

  const setCaseState = useCallback((patch: Patch<CaseState>) => {
    setState((s) => ({ ...s, caseState: applyPatch(s.caseState, patch) }));
  }, []);

  const setDecisionState = useCallback((patch: Patch<DecisionState>) => {
    setState((s) => ({ ...s, decisionState: applyPatch(s.decisionState, patch) }));
  }, []);

  const setActiveProfileId = useCallback((activeProfileId: string | null) => {
    setState((s) => ({ ...s, activeProfileId }));
  }, []);

  const setCaseWorkspace = useCallback((patch: Patch<CaseWorkspace>) => {
    setState((s) => ({ ...s, caseWorkspace: applyPatch(s.caseWorkspace, patch) }));
  }, []);

  const applyCaseExtraction = useCallback((caseData: CaseData, caseFieldSources: AppState['caseFieldSources']) => {
    setState((s) => ({ ...s, caseData, caseFieldSources }));
  }, []);

  const clearEntireCase = useCallback(() => {
    setState({
      ...DEFAULT_STATE,
      activeProfileId: null,
      caseData: { ...DEFAULT_STATE.caseData },
      caseState: {
        ...DEFAULT_STATE.caseState,
        collectedInformation: { ...DEFAULT_STATE.caseState.collectedInformation },
      },
      decisionState: { ...DEFAULT_STATE.decisionState },
      caseFieldSources: { ...DEFAULT_STATE.caseFieldSources },
      caseWorkspace: { ...DEFAULT_STATE.caseWorkspace },
      wechatInputs: { ...DEFAULT_STATE.wechatInputs },
      wechatOutputs: { ...DEFAULT_STATE.wechatOutputs },
      phoneInputs: { ...DEFAULT_STATE.phoneInputs },
      phoneOutputs: { ...DEFAULT_STATE.phoneOutputs },
      tutorInputs: { ...DEFAULT_STATE.tutorInputs },
      tutorOutputs: { ...DEFAULT_STATE.tutorOutputs },
      upgradeInputs: { ...DEFAULT_STATE.upgradeInputs },
      upgradeOutputs: { ...DEFAULT_STATE.upgradeOutputs },
    });
  }, []);

  const setWeChatOutputs = useCallback((patch: Patch<WeChatOutputs>) => {
    setState((s) => ({ ...s, wechatOutputs: applyPatch(s.wechatOutputs, patch) }));
  }, []);

  const setPhoneInputs = useCallback((patch: Patch<PhoneInputs>) => {
    setState((s) => ({ ...s, phoneInputs: applyPatch(s.phoneInputs, patch) }));
  }, []);

  const setPhoneOutputs = useCallback((patch: Patch<PhoneOutputs>) => {
    setState((s) => ({ ...s, phoneOutputs: applyPatch(s.phoneOutputs, patch) }));
  }, []);

  const setTutorInputs = useCallback((patch: Patch<TutorInputs>) => {
    setState((s) => ({ ...s, tutorInputs: applyPatch(s.tutorInputs, patch) }));
  }, []);

  const setTutorOutputs = useCallback((patch: Patch<TutorOutputs>) => {
    setState((s) => ({ ...s, tutorOutputs: applyPatch(s.tutorOutputs, patch) }));
  }, []);

  const setUpgradeInputs = useCallback((patch: Patch<UpgradeInputs>) => {
    setState((s) => ({ ...s, upgradeInputs: applyPatch(s.upgradeInputs, patch) }));
  }, []);

  const setUpgradeOutputs = useCallback((patch: Patch<UpgradeOutputs>) => {
    setState((s) => ({ ...s, upgradeOutputs: applyPatch(s.upgradeOutputs, patch) }));
  }, []);

  const loadEntireState = useCallback((next: AppState) => {
    const caseData = migrateCaseData(next.caseData, next.wechatInputs);
    setState({
      version: 2,
      activeProfileId: typeof next.activeProfileId === 'string' ? next.activeProfileId : null,
      caseData,
      caseState: migrateCaseState(next.caseState),
      decisionState: migrateDecisionState(next.decisionState),
      caseFieldSources: migrateFieldSources(next.caseFieldSources, caseData),
      caseWorkspace: {
        ...DEFAULT_STATE.caseWorkspace,
        ...next.caseWorkspace,
        essay: next.caseWorkspace?.essay ?? next.wechatInputs?.details ?? '',
      },
      wechatInputs: { ...DEFAULT_STATE.wechatInputs, ...next.wechatInputs },
      wechatOutputs: { ...DEFAULT_STATE.wechatOutputs, ...next.wechatOutputs },
      phoneInputs: { ...DEFAULT_STATE.phoneInputs, ...next.phoneInputs },
      phoneOutputs: { ...DEFAULT_STATE.phoneOutputs, ...next.phoneOutputs },
      tutorInputs: { ...DEFAULT_STATE.tutorInputs, ...next.tutorInputs },
      tutorOutputs: { ...DEFAULT_STATE.tutorOutputs, ...next.tutorOutputs },
      upgradeInputs: { ...DEFAULT_STATE.upgradeInputs, ...next.upgradeInputs },
      upgradeOutputs: { ...DEFAULT_STATE.upgradeOutputs, ...next.upgradeOutputs },
    });
  }, []);

  return {
    state,
    setWeChatInputs,
    setCaseData,
    setCaseState,
    setDecisionState,
    setActiveProfileId,
    setCaseWorkspace,
    applyCaseExtraction,
    clearEntireCase,
    setWeChatOutputs,
    setPhoneInputs,
    setPhoneOutputs,
    setTutorInputs,
    setTutorOutputs,
    setUpgradeInputs,
    setUpgradeOutputs,
    loadEntireState,
  };
}

export type AppContext = ReturnType<typeof useAppState>;
