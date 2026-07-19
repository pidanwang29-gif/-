import { AppState } from '../types';

export interface CaseArchive {
  id: string;
  name: string;
  savedAt: number;
  state: AppState;
}

const KEY = 'loveengine_case_archives_v2';

export function loadCaseArchives(): CaseArchive[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]') as CaseArchive[];
    return value.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export function saveCaseArchive(name: string, state: AppState): CaseArchive {
  const archives = loadCaseArchives();
  const archive: CaseArchive = {
    id: `case_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || `案件 ${new Date().toLocaleString('zh-CN')}`,
    savedAt: Date.now(),
    state: JSON.parse(JSON.stringify(state)) as AppState,
  };
  localStorage.setItem(KEY, JSON.stringify([archive, ...archives]));
  return archive;
}

export function deleteCaseArchive(id: string): void {
  localStorage.setItem(KEY, JSON.stringify(loadCaseArchives().filter((item) => item.id !== id)));
}
