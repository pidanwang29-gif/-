import { useCallback, useRef, useState } from 'react';
import {
  Phone,
  ClipboardList,
  Zap,
  Stethoscope,
  Timer,
  ChevronDown,
  ChevronUp,
  Inbox,
  AlertOctagon,
  CheckCircle2,
} from 'lucide-react';
import { AppContext } from '../state';
import { generatePhone } from '../generate';
import { PHONE_OBJECTIONS } from '../types';
import {
  collectPhoneInformation,
  formatPhoneInformationCollectionAnalysis,
  getVerifiedPhoneFactUpdates,
} from '../phone/phoneInformationCollection';
import { OutputCard, EmptyState, ErrorBanner, CopyButton } from './ui';

interface Props {
  ctx: AppContext;
  fullLifecycleRunning: boolean;
}

const OBJECTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;
const OBJECTION_OUTPUT_KEYS = ['objectionA', 'objectionB', 'objectionC', 'objectionD', 'objectionE'] as const;

export default function PhoneTab({ ctx, fullLifecycleRunning }: Props) {
  const {
    state,
    setPhoneInputs,
    setCaseData,
    setCustomerIntelligence,
    setPhoneInformationCollectionAnalysis,
  } = ctx;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [collectionError, setCollectionError] = useState('');
  const [cluesOpen, setCluesOpen] = useState(true);
  const [streaming, setStreaming] = useState<Record<string, boolean>>({});
  const [openObjection, setOpenObjection] = useState<string | null>('A');
  const abortRef = useRef<AbortController | null>(null);
  const collectionAbortRef = useRef<AbortController | null>(null);

  const w = { ...state.wechatInputs, ...state.caseData };

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    setError('');
    abortRef.current = new AbortController();
    setStreaming({
      deepDiagnosis: true, salesRhythm: true,
      objectionA: true, objectionB: true, objectionC: true, objectionD: true, objectionE: true,
    });
    try {
      await generatePhone(ctx, abortRef.current.signal);
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败，请检查 API Key 和网络。');
    } finally {
      setStreaming({
        deepDiagnosis: false, salesRhythm: false,
        objectionA: false, objectionB: false, objectionC: false, objectionD: false, objectionE: false,
      });
      setLoading(false);
    }
  }, [ctx]);

  const handleCollectPhoneInformation = useCallback(async () => {
    setCollectionLoading(true);
    setCollectionError('');
    collectionAbortRef.current = new AbortController();
    try {
      const result = await collectPhoneInformation(
        state.caseData,
        state.customerIntelligence,
        state.phoneInputs,
        collectionAbortRef.current.signal,
      );
      const verifiedFacts = getVerifiedPhoneFactUpdates(
        result.analysis.factUpdates,
        state.phoneInputs,
        state.caseFieldSources,
      );
      if (Object.keys(verifiedFacts).length > 0) {
        setCaseData(verifiedFacts, 'manual');
      }
      const timestamp = result.analysis.generatedAt ?? Date.now();
      setCustomerIntelligence((current) => ({
        currentState: result.intelligencePatch.currentState,
        insights: result.intelligencePatch.insights,
        memories: [
          ...current.memories,
          {
            id: `memory_phone_collection_${timestamp}`,
            source: 'phoneInformationAI',
            timestamp,
            content: [
              '【电话信息采集分析】',
              `- 用户核心痛点：${result.analysis.userPainPoints || result.analysis.coreProblem || '暂无明确判断'}`,
              `- 当前问题分析：${result.analysis.relationshipAnalysis || '暂无明确判断'}`,
              `- 后续推进方向：${result.analysis.nextStageDirection || '暂无明确方向'}`,
              `- 电话成交建议：${result.analysis.conversionAdvice || '暂无明确建议'}`,
            ].join('\n'),
          },
        ],
        sourceRecords: [
          ...current.sourceRecords.filter((record) => record.sourceModule !== 'phoneInformationAI'),
          { sourceModule: 'phoneInformationAI', updatedAt: timestamp },
        ],
      }));
      setPhoneInformationCollectionAnalysis(result.analysis);
    } catch (e) {
      if (collectionAbortRef.current?.signal.aborted) return;
      setCollectionError(e instanceof Error ? e.message : '电话信息采集分析生成失败，请检查AI配置后重试。');
    } finally {
      if (!collectionAbortRef.current?.signal.aborted) setCollectionLoading(false);
    }
  }, [setCaseData, setCustomerIntelligence, setPhoneInformationCollectionAnalysis, state.caseData, state.caseFieldSources, state.customerIntelligence, state.phoneInputs]);

  const hasOutput =
    state.phoneOutputs.deepDiagnosis ||
    state.phoneOutputs.salesRhythm ||
    OBJECTION_OUTPUT_KEYS.some((k) => state.phoneOutputs[k]);

  const inheritedItems = [
    { label: '双方年龄', value: w.age },
    { label: '在一起时间', value: w.duration },
    { label: '分手核心原因', value: w.breakupReason },
    { label: '吵架导火索', value: w.fightTrigger },
    { label: '谁提的分手', value: w.whoBrokeUp },
    { label: '分手天数', value: w.breakupDays },
    { label: '已做挽回动作', value: w.actions },
  ].filter((i) => i.value);

  const hasInherited = inheritedItems.length > 0;

  const hasObjections = OBJECTION_OUTPUT_KEYS.some((k) => state.phoneOutputs[k]);
  const hasPhoneInformationCollection = state.phoneInformationCollectionAnalysis.generatedAt !== null;
  const phoneInformationCollectionContent = formatPhoneInformationCollectionAnalysis(state.phoneInformationCollectionAnalysis);

  return (
    <div className="grid lg:grid-cols-2 gap-4 h-full">
      {/* Left Column - Inputs */}
      <div className="glass-panel p-4 overflow-y-auto scrollbar-thin pr-2 space-y-4 h-[calc(100vh-140px)]">
        {/* Inherited Data Panel */}
        <div className="glass-card overflow-hidden">
          <button
            onClick={() => setCluesOpen((v) => !v)}
            className="w-full flex items-center justify-between p-3.5 hover:bg-ink-700/30 transition-colors"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-ink-100">
              <ClipboardList size={15} className="text-gold-600" />
              📋 微信端线索摘要（已继承）
              <span className="text-xs font-normal text-ink-400">
                {hasInherited ? `${inheritedItems.length} 项` : '（空）'}
              </span>
            </span>
            {cluesOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          <div className={`grid transition-all duration-300 ease-out ${cluesOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
            <div className="overflow-hidden">
              <div className="p-3.5 pt-0 space-y-2">
                {hasInherited ? (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {inheritedItems.map((item) => (
                      <div key={item.label} className="bg-ink-900/60 border border-ink-700/50 rounded-lg p-2.5">
                        <p className="text-[10px] uppercase tracking-wider text-ink-500 font-semibold mb-0.5">{item.label}</p>
                        <p className="text-xs text-ink-100 leading-snug">{item.value}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-ink-400 text-center py-3">微信端尚未录入线索，请先在 TAB 1 填写。</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
          <button
            onClick={handleGenerate}
            disabled={loading || fullLifecycleRunning}
            className="btn-primary w-full text-sm"
          >
            <Zap size={15} />
            {loading ? '生成中...' : '⚡ 一键更新电话攻坚方案'}
          </button>
        </div>

        <div className="glass-card p-4 space-y-3">
          <h2 className="section-title">
            <Phone size={15} className="text-accent-400" />
            电话攻坚·深度线索录入
          </h2>

          {collectionError && <ErrorBanner message={collectionError} onDismiss={() => setCollectionError('')} />}
          <button
            onClick={handleCollectPhoneInformation}
            disabled={collectionLoading || fullLifecycleRunning}
            className="btn-primary w-full text-sm"
          >
            <ClipboardList size={15} />
            {collectionLoading ? '电话信息采集分析中...' : '启动电话信息采集AI'}
          </button>

          <div>
            <label className="premium-label text-[11px]">
              9. 日常相处模式与家庭地位
              <span className="text-ink-500 normal-case font-normal ml-1">（平时谁听谁的？吵架了谁先认错低头？）</span>
            </label>
            <textarea
              value={state.phoneInputs.interactionMode}
              onChange={(e) => setPhoneInputs({ interactionMode: e.target.value })}
              placeholder="例如：平时大事他听我的、小事我听他的，吵架了他先冷战三天再找我认错..."
              rows={2}
              className="premium-input resize-y text-xs"
            />
          </div>

          <div>
            <label className="premium-label text-[11px]">
              10. 压死骆驼的最后一根稻草
              <span className="text-ink-500 normal-case font-normal ml-1">（最终致使关系崩盘的导火索事件是什么？）</span>
            </label>
            <textarea
              value={state.phoneInputs.coreConflict}
              onChange={(e) => setPhoneInputs({ coreConflict: e.target.value })}
              placeholder="例如：异地三年他累了、他父母反对、我作闹过度他彻底心死..."
              rows={2}
              className="premium-input resize-y text-xs"
            />
          </div>

          <div>
            <label className="premium-label text-[11px]">
              11. 前任性格底色与防御倾向
              <span className="text-ink-500 normal-case font-normal ml-1">（遇到冲突时是爱逃避冷战，还是瞬间爆发？）</span>
            </label>
            <textarea
              value={state.phoneInputs.exPersonality}
              onChange={(e) => setPhoneInputs({ exPersonality: e.target.value })}
              placeholder="例如：回避型，遇到矛盾就冷暴力消失；或者爆发型，会跟我对着吵..."
              rows={2}
              className="premium-input resize-y text-xs"
            />
          </div>

          <div>
            <label className="premium-label text-[11px]">
              12. 现实利益与环境纠葛
              <span className="text-ink-500 normal-case font-normal ml-1">（是否有同居、债务、共同宠物、同事同学关系？）</span>
            </label>
            <textarea
              value={state.phoneInputs.interestTies}
              onChange={(e) => setPhoneInputs({ interestTies: e.target.value })}
              placeholder="例如：同居中、有共同贷款、一起养了只猫、是同事..."
              rows={2}
              className="premium-input resize-y text-xs"
            />
          </div>

          <div>
            <label className="premium-label text-[11px]">13. 电话通话·突发细节线索实时补充</label>
            <textarea
              value={state.phoneInputs.liveDetails}
              onChange={(e) => setPhoneInputs({ liveDetails: e.target.value })}
              placeholder="通话中新暴露的细节，如客户突然哭诉前任昨晚拉黑了她..."
              rows={3}
              className="premium-input resize-y text-xs"
            />
          </div>

        </div>
      </div>

      {/* Right Column - Outputs */}
      <div className="space-y-3 overflow-y-auto scrollbar-thin pr-2 h-[calc(100vh-140px)]">
        {!hasOutput && !loading && !streaming.deepDiagnosis && (
          <div className="glass-panel">
            <EmptyState
              icon={<Inbox size={40} />}
              text="基于已确认客户资料，点击生成获取完整攻坚方案。所有5类抗拒话术将预先生成。"
            />
          </div>
        )}

        {(state.phoneOutputs.deepDiagnosis || streaming.deepDiagnosis) && (
          <OutputCard
            title="深度研判：情感供需链断裂点分析"
            icon={<Stethoscope size={16} />}
            content={state.phoneOutputs.deepDiagnosis}
            streaming={streaming.deepDiagnosis}
            accent="red"
            badge="≤200字"
          />
        )}

        {(state.phoneOutputs.salesRhythm || streaming.salesRhythm) && (
          <OutputCard
            title="🔥 60分钟夺魂通话销售节奏表与高姿态推拉式逼单"
            icon={<Timer size={16} />}
            content={state.phoneOutputs.salesRhythm}
            streaming={streaming.salesRhythm}
            accent="gold"
            badge="5阶段"
            defaultCollapsed={false}
          />
        )}

        {/* Pre-loaded Objection Accordion */}
        {(hasObjections || streaming.objectionA) && (
          <div className="glass-card p-4 space-y-2.5 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-emerald-500 to-emerald-600" />
            <div className="flex items-center gap-2 pt-0.5">
              <AlertOctagon size={16} className="text-emerald-600" />
              <span className="text-sm font-bold text-ink-100">⚡ 瞬时无延迟反抗拒话术中心</span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                预加载·零延迟
              </span>
            </div>
            <div className="space-y-1.5">
              {OBJECTION_KEYS.map((key, idx) => {
                const outputKey = OBJECTION_OUTPUT_KEYS[idx];
                const content = state.phoneOutputs[outputKey];
                const isStreaming = streaming[outputKey];
                const isOpen = openObjection === key;
                return (
                  <div key={key} className="border border-ink-700 rounded-lg overflow-hidden">
                    <button
                      onClick={() => setOpenObjection(isOpen ? null : key)}
                      className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-ink-700/30 transition-colors"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold text-ink-100">
                        <span className="w-5 h-5 rounded bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[10px] text-emerald-700 font-bold">
                          {key}
                        </span>
                        {PHONE_OBJECTIONS[key]}
                        {content && !isStreaming && (
                          <CheckCircle2 size={12} className="text-emerald-600" />
                        )}
                        {isStreaming && (
                          <span className="text-[10px] text-accent-600 animate-pulse">加载中...</span>
                        )}
                      </span>
                      {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <div className={`grid transition-all duration-300 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                      <div className="overflow-hidden">
                        <div className="p-3 pt-1 space-y-2">
                          {isStreaming && !content ? (
                            <div className="space-y-2">
                              <div className="skeleton-line w-full" />
                              <div className="skeleton-line w-11/12" />
                              <div className="skeleton-line w-4/5" />
                            </div>
                          ) : (
                            <>
                              <div className="text-sm leading-relaxed text-ink-200 whitespace-pre-wrap">
                                {content}
                                {isStreaming && <span className="inline-block w-1.5 h-4 bg-emerald-500 ml-0.5 animate-pulse" />}
                              </div>
                              {content && !isStreaming && (
                                <CopyButton text={content} />
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {(hasPhoneInformationCollection || collectionLoading) && (
          <OutputCard
            title="电话信息采集分析"
            icon={<ClipboardList size={16} />}
            content={hasPhoneInformationCollection ? phoneInformationCollectionContent : ''}
            streaming={collectionLoading}
            accent="sky"
          />
        )}
      </div>
    </div>
  );
}
