import { AnalysisResult } from '../types';
import { CopyButton } from './ui';

export default function AnalysisPanel({ result, chat = false }: { result: AnalysisResult; chat?: boolean }) {
  if (chat) {
    const stage = result.consultationStage;
    const caseState = result.caseState;
    const stageRows = [
      ['当前阶段核心目标', stage?.coreGoal],
      ['导师下一步最应该做什么', stage?.nextAction],
      ['导师下一步最应该问什么或说什么', stage?.nextQuestionOrStatement],
      ['不要说及需要避免', stage?.avoid],
    ] as const;

    return (
      <div className="space-y-4 text-sm leading-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="border-b border-slate-200 pb-3">
            <p className="text-base font-bold text-orange-800">咨询阶段判断</p>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {[
              ['当前阶段', caseState?.stage || stage?.stage || '暂无'],
              ['阶段完成度', caseState ? `${caseState.stageCompletion}%` : '暂无'],
              ['当前目标', caseState?.coreGoal || stage?.coreGoal || '暂无'],
              ['当前风险', caseState?.primaryRisk || '暂无'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-orange-100 bg-orange-50/60 px-3.5 py-3">
                <p className="text-xs font-semibold text-orange-800">{label}</p>
                <p className="mt-1 font-bold text-slate-900">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            {stageRows.map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 px-3.5 py-3">
                <p className="font-bold text-slate-900">{label}</p>
                <p className="mt-1 whitespace-pre-wrap text-slate-700 leading-6">{value || '暂无'}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <p className="text-base font-bold text-orange-800">客户情况总结话术</p>
            {result.customerSummary && <CopyButton text={result.customerSummary} />}
          </div>
          <p className="mt-4 whitespace-pre-wrap text-slate-700 leading-7">{result.customerSummary || '暂无'}</p>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <p className="text-base font-bold text-orange-800">建议回复</p>
            {result.suggestedReply && <CopyButton text={result.suggestedReply} />}
          </div>
          <p className="mt-4 whitespace-pre-wrap text-slate-700 leading-7">{result.suggestedReply || '暂无'}</p>
        </section>
      </div>
    );
  }

  const blocks = [
    ['已识别', result.identified],
    ['待补充', result.missing],
    ['建议继续询问', result.nextQuestions],
  ] as const;
  return (
    <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 space-y-2 text-xs">
      {blocks.map(([title, items]) => (
        <div key={title}>
          <p className="font-bold text-orange-800">【{title}】</p>
          <p className="text-slate-700 mt-0.5 whitespace-pre-wrap">{items.length ? items.join('；') : '无'}</p>
        </div>
      ))}
    </div>
  );
}
