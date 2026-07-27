import {
  AnalysisResult,
  EightQuestionState,
  WechatConsultationEntryState,
  WechatFlowStage,
  WechatFormalSummaryState,
} from '../types';
import { CopyButton } from './ui';
import CollapsibleCard from './common/CollapsibleCard';

const WECHAT_STAGE_PRESENTATION: Record<WechatFlowStage, { label: string; goal: string }> = {
  CONSULTATION_ENTRY: {
    label: '咨询进入期',
    goal: '确认客户的情感咨询需求并完成初步承接',
  },
  QUESTION_COLLECTION: {
    label: '八问信息收集期',
    goal: '按固定顺序完成八项案件信息的收集与确认',
  },
  ANALYSIS_SUMMARY: {
    label: '分析总结期',
    goal: '基于已确认八问生成可直接发送的专业分析总结',
  },
  PHONE_GUIDE: {
    label: '电话咨询引导期',
    goal: '说明电话咨询价值并尊重客户选择',
  },
};

interface WechatProgramState {
  stage: WechatFlowStage;
  eightQuestionState: EightQuestionState;
  consultationEntryState: WechatConsultationEntryState;
  formalSummaryState: WechatFormalSummaryState;
}

function getStageCompletion(program: WechatProgramState): number {
  if (program.stage === 'CONSULTATION_ENTRY') {
    const { consultationDemandStatus, aiAcknowledgementCompleted } = program.consultationEntryState;
    return consultationDemandStatus === 'confirmed' && aiAcknowledgementCompleted ? 100 : 0;
  }
  if (program.stage === 'QUESTION_COLLECTION') {
    const confirmedCount = Object.values(program.eightQuestionState.fields)
      .filter((status) => status === 'confirmed').length;
    return Math.round((confirmedCount / 8) * 100);
  }
  if (program.stage === 'ANALYSIS_SUMMARY') {
    return program.formalSummaryState.status === 'generated' ? 100 : 0;
  }
  return 100;
}

export default function AnalysisPanel({
  result,
  chat = false,
  wechatProgramState,
}: {
  result: AnalysisResult;
  chat?: boolean;
  wechatProgramState?: WechatProgramState;
}) {
  if (chat) {
    const stage = result.consultationStage;
    const caseState = result.caseState;
    const programStage = wechatProgramState
      ? WECHAT_STAGE_PRESENTATION[wechatProgramState.stage]
      : null;
    const stageRows = [
      ['本轮沟通目标', stage?.coreGoal],
      ['导师下一步最应该做什么', stage?.nextAction],
      ['导师下一步最应该问什么或说什么', stage?.nextQuestionOrStatement],
      ['不要说及需要避免', stage?.avoid],
    ] as const;

    return (
      <div className="space-y-4 text-sm leading-6">
        <CollapsibleCard
          title="咨询阶段判断"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          titleClassName="border-b border-slate-200 pb-3 text-base font-bold text-orange-800"
          contentClassName="pt-4"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ['当前阶段', programStage?.label || '暂无'],
              ['阶段完成度', wechatProgramState ? `${getStageCompletion(wechatProgramState)}%` : '暂无'],
              ['正式阶段核心目标', programStage?.goal || '暂无'],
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
        </CollapsibleCard>
        <CollapsibleCard
          title="客户情况总结话术"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          titleClassName="border-b border-slate-200 pb-3 text-base font-bold text-orange-800"
          contentClassName="pt-4"
          headerActions={result.customerSummary ? <CopyButton text={result.customerSummary} /> : undefined}
        >
          <p className="whitespace-pre-wrap text-slate-700 leading-7">{result.customerSummary || '暂无'}</p>
        </CollapsibleCard>
        <CollapsibleCard
          title="建议回复"
          defaultCollapsed={false}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          titleClassName="border-b border-slate-200 pb-3 text-base font-bold text-orange-800"
          contentClassName="pt-4"
          headerActions={result.suggestedReply ? <CopyButton text={result.suggestedReply} /> : undefined}
        >
          <p className="whitespace-pre-wrap text-slate-700 leading-7">{result.suggestedReply || '暂无'}</p>
        </CollapsibleCard>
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
