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
} from './types';

const STORAGE_KEY = 'loveengine_state_v1';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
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
    } catch {
      // storage full or unavailable — ignore silently
    }
  }, [state]);

  const setWeChatInputs = useCallback((patch: Patch<WeChatInputs>) => {
    setState((s) => ({ ...s, wechatInputs: applyPatch(s.wechatInputs, patch) }));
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
    setState({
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
