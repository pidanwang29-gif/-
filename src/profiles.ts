import type { AppState } from './types';

export interface ClientProfile {
  id: string;
  name: string;
  savedAt: number;
  state: AppState;
}

const PROFILES_KEY = 'loveengine_profiles_v1';

export function loadProfiles(): ClientProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as ClientProfile[];
    return arr.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: ClientProfile[]): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // ignore
  }
}

export function saveProfile(name: string, state: AppState): ClientProfile {
  const profiles = loadProfiles();
  const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const profile: ClientProfile = {
    id,
    name: name.trim() || `客户档案 ${new Date().toLocaleString('zh-CN')}`,
    savedAt: Date.now(),
    state: JSON.parse(JSON.stringify({ ...state, activeProfileId: id })) as AppState,
  };
  profiles.push(profile);
  saveProfiles(profiles);
  return profile;
}

export function updateProfileState(id: string, state: AppState): void {
  const profiles = loadProfiles();
  const index = profiles.findIndex((profile) => profile.id === id);
  if (index < 0) return;
  profiles[index] = {
    ...profiles[index],
    savedAt: Date.now(),
    state: JSON.parse(JSON.stringify({ ...state, activeProfileId: id })) as AppState,
  };
  saveProfiles(profiles);
}

export function deleteProfile(id: string): void {
  const profiles = loadProfiles().filter((p) => p.id !== id);
  saveProfiles(profiles);
}

export function renameProfile(id: string, name: string): void {
  const profiles = loadProfiles();
  const idx = profiles.findIndex((p) => p.id === id);
  if (idx >= 0) {
    profiles[idx] = { ...profiles[idx], name: name.trim() || profiles[idx].name };
    saveProfiles(profiles);
  }
}
