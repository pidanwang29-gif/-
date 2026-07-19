import { useCallback, useRef, useState, DragEvent } from 'react';
import {
  MessageCircle,
  Copy,
  Check,
  FileText,
  Upload,
  Sparkles,
  FileImage,
  X,
  Brain,
  Stethoscope,
  Anchor,
  Shield,
  Rocket,
  Search,
  Loader2,
} from 'lucide-react';
import { AppContext } from '../state';
import { generateWeChat } from '../generate';
import { generateRaw } from '../ai';
import { buildPersonalityAnalysisPrompt } from '../prompts';
import {
  CONTACT_STATUS_OPTIONS,
  ATTACHMENT_OPTIONS,
  ContactStatus,
  AttachmentStyle,
} from '../types';
import { OutputCard, EmptyState, ErrorBanner } from './ui';

const COPY_TEXT = `👉 宝贝，为了老师能帮你做个初步评估，你先简单回答这几个基础问题：
1. 双方年龄
2. 在在一起多久
3. 分手核心原因
4. 分手前经常因为什么吵架
5. 谁提的分手
6. 分手多久了
7. 已做的挽回动作
8. 双方目前还有哪些联系方式？（正常/仅微信拉黑/全网拉黑/电话拒接）`;

const FIELDS = [
  { key: 'age', label: '1. 双方年龄', placeholder: '例如：男28，女26' },
  { key: 'duration', label: '2. 在一起时间', placeholder: '例如：2年半' },
  { key: 'breakupReason', label: '3. 分手核心原因', placeholder: '例如：性格不合、父母反对' },
  { key: 'fightTrigger', label: '4. 吵架导火索与频次', placeholder: '例如：回消息慢、家务、前任问题...' },
  { key: 'whoBrokeUp', label: '5. 谁主动提的分手', placeholder: '例如：男方提的' },
  { key: 'breakupDays', label: '6. 分手天数/时间', placeholder: '例如：分手12天' },
  { key: 'actions', label: '7. 已做的挽回动作', placeholder: '例如：送礼物、写长文、微信轰炸' },
] as const;

interface Props {
  ctx: AppContext;
  onFullLifecycle: () => void;
  fullLifecycleRunning: boolean;
}

export default function WeChatTab({ ctx, onFullLifecycle, fullLifecycleRunning }: Props) {
  const { state, setWeChatInputs } = ctx;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [copyHint, setCopyHint] = useState(false);
  const [streaming, setStreaming] = useState<Record<string, boolean>>({});
  const [personalityLoading, setPersonalityLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        setError('请上传图片格式的聊天截图。');
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        setError('图片过大，请上传 4MB 以下的截图。');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setWeChatInputs({ fileName: file.name, fileDataUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    },
    [setWeChatInputs]
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleCopyTemplate = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(COPY_TEXT);
      setCopyHint(true);
      setTimeout(() => setCopyHint(false), 1500);
    } catch {
      // ignore
    }
  }, []);

  const handleGenerateSingle = useCallback(async () => {
    setLoading(true);
    setError('');
    abortRef.current = new AbortController();
    setStreaming({ personalityAnalysis: true, diagnosis: true, hookScript: true, defenseScript: true });
    try {
      await generateWeChat(ctx, abortRef.current.signal);
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败，请检查 API Key 和网络。');
    } finally {
      setStreaming({ personalityAnalysis: false, diagnosis: false, hookScript: false, defenseScript: false });
      setLoading(false);
    }
  }, [ctx]);

  const handleSmartPersonality = useCallback(async () => {
    setPersonalityLoading(true);
    setError('');
    try {
      const raw = await generateRaw(buildPersonalityAnalysisPrompt(state), 0.5);
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as {
          userAttachment: AttachmentStyle;
          exAttachment: AttachmentStyle;
          reasoning: string;
        };
        if (parsed.userAttachment) {
          setWeChatInputs({ userAttachment: parsed.userAttachment } as never);
        }
        if (parsed.exAttachment) {
          setWeChatInputs({ exAttachment: parsed.exAttachment } as never);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '智能研判失败，请手动选择。');
    } finally {
      setPersonalityLoading(false);
    }
  }, [state, setWeChatInputs]);

  const hasOutput =
    state.wechatOutputs.personalityAnalysis ||
    state.wechatOutputs.diagnosis ||
    state.wechatOutputs.hookScript ||
    state.wechatOutputs.defenseScript;

  return (
    <div className="grid lg:grid-cols-2 gap-4 h-full">
      {/* Left Column - Inputs */}
      <div className="glass-panel p-4 overflow-y-auto scrollbar-thin pr-2 space-y-4 h-[calc(100vh-140px)]">
        <div className="glass-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">
              <MessageCircle size={15} className="text-accent-400" />
              微信初诊话术模板
            </h2>
            <button onClick={handleCopyTemplate} className="copy-btn" type="button">
              {copyHint ? (
                <>
                  <Check size={13} className="text-emerald-600" />
                  <span className="text-emerald-600">已复制</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  一键复制
                </>
              )}
            </button>
          </div>
          <div className="bg-ink-750 border border-ink-700 rounded-lg p-3 text-xs text-ink-200 leading-relaxed whitespace-pre-wrap font-serif">
            {COPY_TEXT}
          </div>
        </div>

        <div className="glass-card p-4 space-y-3">
          <h2 className="section-title">
            <FileText size={15} className="text-accent-400" />
            结构化问诊录入
          </h2>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <label className="premium-label text-[11px]">{f.label}</label>
                <input
                  type="text"
                  value={state.wechatInputs[f.key]}
                  onChange={(e) => setWeChatInputs({ [f.key]: e.target.value } as never)}
                  placeholder={f.placeholder}
                  className="premium-input text-xs"
                />
              </div>
            ))}
          </div>

          {/* Contact Status Dropdown */}
          <div>
            <label className="premium-label text-[11px]">8. 当前联系方式状态</label>
            <select
              value={state.wechatInputs.contactStatus}
              onChange={(e) => setWeChatInputs({ contactStatus: e.target.value as ContactStatus } as never)}
              className="premium-input cursor-pointer text-xs"
            >
              {CONTACT_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          {/* Personality Section */}
          <div className="border border-ink-700 rounded-lg p-3 space-y-2.5 bg-ink-750">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-ink-200">双方人格板块</span>
              <button
                onClick={handleSmartPersonality}
                disabled={personalityLoading || fullLifecycleRunning}
                className="flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-accent-50 border border-accent-200 text-accent-700 hover:bg-accent-100 transition-all disabled:opacity-50"
              >
                {personalityLoading ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Search size={12} />
                )}
                智能研判人格
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="premium-label text-[10px]">用户依恋类型</label>
                <select
                  value={state.wechatInputs.userAttachment}
                  onChange={(e) => setWeChatInputs({ userAttachment: e.target.value as AttachmentStyle } as never)}
                  className="premium-input cursor-pointer text-xs"
                >
                  {ATTACHMENT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="premium-label text-[10px]">前任依恋类型</label>
                <select
                  value={state.wechatInputs.exAttachment}
                  onChange={(e) => setWeChatInputs({ exAttachment: e.target.value as AttachmentStyle } as never)}
                  className="premium-input cursor-pointer text-xs"
                >
                  {ATTACHMENT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="premium-label text-[11px]">9. 案情细节补充 / 聊天截图解析</label>
            <textarea
              value={state.wechatInputs.details}
              onChange={(e) => setWeChatInputs({ details: e.target.value })}
              placeholder="粘贴客户自述、小作文、或聊天记录文字..."
              rows={4}
              className="premium-input resize-y min-h-[90px] text-xs"
            />
          </div>

          <div>
            <label className="premium-label text-[11px]">上传聊天记录截图</label>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className={`relative cursor-pointer rounded-lg border-2 border-dashed p-4 text-center transition-all duration-200 ${
                dragOver ? 'border-accent-500 bg-accent-50' : 'border-ink-600 hover:border-ink-500 hover:bg-ink-700/30'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
              />
              {state.wechatInputs.fileName ? (
                <div className="flex items-center justify-center gap-2">
                  <FileImage size={18} className="text-accent-400" />
                  <span className="text-xs text-ink-200 truncate max-w-[200px]">{state.wechatInputs.fileName}</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); setWeChatInputs({ fileName: null, fileDataUrl: null }); }}
                    className="text-ink-400 hover:text-red-500 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Upload size={20} className="mx-auto text-ink-400" />
                  <p className="text-xs text-ink-300">拖拽截图到此处，或点击上传</p>
                  <p className="text-[10px] text-ink-500">PNG / JPG，4MB 以内</p>
                </div>
              )}
            </div>
          </div>

          {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

          {/* Dual action buttons */}
          <div className="space-y-2">
            <button
              onClick={handleGenerateSingle}
              disabled={loading || fullLifecycleRunning}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles size={15} />
              {loading ? '生成中...' : '生成轻量微信诊断'}
            </button>
            <button
              onClick={onFullLifecycle}
              disabled={loading || fullLifecycleRunning}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Rocket size={15} />
              {fullLifecycleRunning ? '全流程生成中...' : '⚡ 启动全流程一键诊断'}
            </button>
            <p className="text-[11px] text-ink-500 text-center leading-relaxed">
              全流程将自动生成微信→电话→导师→升级四阶段方案
            </p>
          </div>
        </div>
      </div>

      {/* Right Column - Outputs */}
      <div className="space-y-3 overflow-y-auto scrollbar-thin pr-2 h-[calc(100vh-140px)]">
        {!hasOutput && !loading && !streaming.diagnosis && (
          <div className="glass-panel">
            <EmptyState
              icon={<Stethoscope size={40} />}
              text="填写左侧线索后，点击生成按钮获取诊断报告与预约话术。"
            />
          </div>
        )}

        {(state.wechatOutputs.personalityAnalysis || streaming.personalityAnalysis) && (
          <OutputCard
            title="双向依恋人格磁场排异深度解析"
            icon={<Brain size={16} />}
            content={state.wechatOutputs.personalityAnalysis}
            streaming={streaming.personalityAnalysis}
            accent="accent"
          />
        )}

        {(state.wechatOutputs.diagnosis || streaming.diagnosis) && (
          <OutputCard
            title="专家评估：情感核心死因复盘"
            icon={<Stethoscope size={16} />}
            content={state.wechatOutputs.diagnosis}
            streaming={streaming.diagnosis}
            accent="red"
            badge="≤200字"
          />
        )}

        {(state.wechatOutputs.hookScript || streaming.hookScript) && (
          <OutputCard
            title="专业初诊·微信破冰/预约通话话术"
            icon={<Anchor size={16} />}
            content={state.wechatOutputs.hookScript}
            streaming={streaming.hookScript}
            accent="gold"
            badge="导师发给客户"
          />
        )}

        {(state.wechatOutputs.defenseScript || streaming.defenseScript) && (
          <OutputCard
            title="初诊抗拒点防守策略表"
            icon={<Shield size={16} />}
            content={state.wechatOutputs.defenseScript}
            streaming={streaming.defenseScript}
            accent="emerald"
          />
        )}
      </div>
    </div>
  );
}
