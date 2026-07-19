import { AppState } from '../types';

export function toPromptState(state: AppState): AppState {
  return {
    ...state,
    wechatInputs: {
      ...state.wechatInputs,
      ...state.caseData,
      details: '',
      fileName: null,
      fileDataUrl: null,
    },
  };
}
