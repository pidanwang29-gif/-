import {
  BrainCircuit,
  Clock3,
  HeartPulse,
  History,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { CustomerIntelligence } from '../types';
import CollapsibleCard from './common/CollapsibleCard';

interface Props {
  intelligence: CustomerIntelligence;
}

interface FieldProps {
  label: string;
  value: string;
}

function ReadonlyField({ label, value }: FieldProps) {
  return (
    <div className="rounded-xl border border-ink-700/60 bg-ink-900/55 p-3.5">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">{label}</p>
      <p className={`text-sm leading-relaxed ${value ? 'text-ink-100' : 'text-ink-500'}`}>
        {value || '暂无认知数据'}
      </p>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="text-accent-500">{icon}</span>
      <h2 className="text-sm font-bold text-ink-100">{title}</h2>
    </div>
  );
}

function formatTime(timestamp: number): string {
  if (!timestamp) return '暂无更新时间';
  return new Date(timestamp).toLocaleString('zh-CN');
}

export default function CustomerProfileTab({ intelligence }: Props) {
  const memories = [...intelligence.memories].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div className="h-full overflow-y-auto pr-2 scrollbar-thin">
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="glass-card p-4">
          <SectionTitle icon={<UserRound size={16} />} title="客户基础画像" />
          <div className="grid gap-3 sm:grid-cols-2">
            <ReadonlyField label="基础情况" value={intelligence.profile.basicSituation} />
            <ReadonlyField label="关系背景" value={intelligence.profile.relationshipBackground} />
          </div>
        </section>

        <section className="glass-card p-4">
          <SectionTitle icon={<HeartPulse size={16} />} title="当前状态" />
          <div className="grid gap-3 sm:grid-cols-2">
            <ReadonlyField label="当前情绪" value={intelligence.currentState.emotion} />
            <ReadonlyField label="当前咨询阶段" value={intelligence.currentState.consultationStage} />
            <ReadonlyField label="信任程度" value={intelligence.currentState.trustLevel} />
            <ReadonlyField label="付费意向" value={intelligence.currentState.paymentIntent} />
            <div className="sm:col-span-2">
              <ReadonlyField label="当前风险" value={intelligence.currentState.currentRisk} />
            </div>
          </div>
        </section>

        <section className="glass-card p-4 xl:col-span-2">
          <CollapsibleCard
            title={<span className="flex items-center gap-2"><BrainCircuit size={16} className="text-accent-500" />AI核心认知</span>}
            titleClassName="text-sm font-bold text-ink-100"
            contentClassName="pt-3"
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <ReadonlyField label="核心问题" value={intelligence.insights.coreProblem} />
              <ReadonlyField label="关系矛盾" value={intelligence.insights.relationshipConflict} />
              <ReadonlyField label="心理需求" value={intelligence.insights.psychologicalNeed} />
              <ReadonlyField label="行为模式" value={intelligence.insights.behaviorPattern} />
            </div>
          </CollapsibleCard>
        </section>

        <section className="glass-card p-4 xl:col-span-2">
          <CollapsibleCard
            title={<span className="flex items-center gap-2"><History size={16} className="text-accent-500" />AI认知记录</span>}
            titleClassName="text-sm font-bold text-ink-100"
            contentClassName="pt-3"
          >
            {memories.length > 0 ? (
              <div className="space-y-3">
                {memories.map((memory) => (
                  <article key={memory.id} className="rounded-xl border border-ink-700/60 bg-ink-900/55 p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-400">
                      <span className="flex items-center gap-1.5">
                        <ShieldAlert size={12} className="text-accent-500" />
                        信息来源：{memory.source || '未知来源'}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock3 size={12} />
                        更新时间：{formatTime(memory.timestamp)}
                      </span>
                    </div>
                    <p className={`whitespace-pre-wrap text-sm leading-relaxed ${memory.content ? 'text-ink-100' : 'text-ink-500'}`}>
                      {memory.content || '暂无认知数据'}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-ink-700 bg-ink-900/35 px-4 py-10 text-center">
                <BrainCircuit size={30} className="mx-auto mb-3 text-ink-600" />
                <p className="text-sm text-ink-500">暂无 AI 认知记录</p>
              </div>
            )}
          </CollapsibleCard>
        </section>
      </div>
    </div>
  );
}
