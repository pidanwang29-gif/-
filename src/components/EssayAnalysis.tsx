import { useCallback, useState } from 'react';
import { FileText, Loader2, Sparkles } from 'lucide-react';
import { AppContext } from '../state';
import { extractCaseData, toAnalysisResult } from '../case/analysis';
import { buildEssayExtractionPrompt } from '../case/analysisPrompts';
import { mergeExtractedCaseData } from '../case/caseSync';
import AnalysisPanel from './AnalysisPanel';

export default function EssayAnalysis({ ctx, onError }: { ctx: AppContext; onError: (value: string) => void }) {
  const { state, setCaseWorkspace, setWeChatInputs, applyCaseExtraction } = ctx;
  const [loading, setLoading] = useState(false);
  const analyze = useCallback(async (overwrite = false) => {
    if (!state.caseWorkspace.essay.trim()) return;
    setLoading(true);
    onError('');
    try {
      const result = await extractCaseData(buildEssayExtractionPrompt(state.caseWorkspace.essay));
      const merged = mergeExtractedCaseData(state.caseData, state.caseFieldSources, result.data, 'essay-ai', overwrite);
      applyCaseExtraction(merged.data, merged.sources);
      setCaseWorkspace({ essayAnalysis: toAnalysisResult(result) });
    } catch (error) {
      onError(error instanceof Error ? error.message : '小作文识别失败。');
    } finally {
      setLoading(false);
    }
  }, [applyCaseExtraction, onError, setCaseWorkspace, state]);

  return (
    <div>
      <label className="premium-label text-[11px] flex items-center gap-1"><FileText size={12} />9. 案情细节补充 / 聊天截图解析</label>
      <textarea
        value={state.caseWorkspace.essay}
        onChange={(event) => { setCaseWorkspace({ essay: event.target.value }); setWeChatInputs({ details: event.target.value }); }}
        placeholder="粘贴客户自述、小作文、或聊天记录文字..."
        rows={4}
        className="premium-input resize-y min-h-[90px] text-xs"
      />
      <div className="grid grid-cols-2 gap-2 mt-2">
        <button type="button" onClick={() => analyze(false)} disabled={loading || !state.caseWorkspace.essay.trim()} className="btn-gold text-xs"><Sparkles size={13} />{loading ? <Loader2 size={13} className="animate-spin" /> : 'AI识别并同步八问'}</button>
        <button type="button" onClick={() => analyze(true)} disabled={loading || !state.caseWorkspace.essay.trim()} className="btn-ghost text-xs">重新覆盖八问</button>
      </div>
      {state.caseWorkspace.essayAnalysis && <div className="mt-2"><AnalysisPanel result={state.caseWorkspace.essayAnalysis} /></div>}
    </div>
  );
}
