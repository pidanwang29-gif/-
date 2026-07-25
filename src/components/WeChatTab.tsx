import { useCallback, useState } from 'react';
import { Check, Copy, FileText, MessageCircle } from 'lucide-react';
import { AppContext } from '../state';
import { ATTACHMENT_OPTIONS, AttachmentStyle } from '../types';
import CaseDataForm from './CaseDataForm';
import WeChatChat from './WeChatChat';

const COPY_TEXT = `👉 宝贝，为了老师能帮你做个初步评估，你先简单回答这几个基础问题：
1. 双方年龄
2. 在一起多久
3. 分手核心原因
4. 分手前经常因为什么吵架
5. 谁提的分手
6. 分手多久了
7. 已做的挽回动作
8. 双方目前还有哪些联系方式？（正常/仅微信拉黑/全网拉黑/电话拒接）`;

interface Props {
  ctx: AppContext;
  onFullLifecycle: () => void;
  fullLifecycleRunning: boolean;
}

export default function WeChatTab({ ctx }: Props) {
  const { state, setWeChatInputs } = ctx;
  const [error, setError] = useState('');
  const [copyHint, setCopyHint] = useState(false);

  const handleCopyTemplate = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(COPY_TEXT);
      setCopyHint(true);
      setTimeout(() => setCopyHint(false), 1500);
    } catch {
      // Clipboard access can be unavailable in some embedded browsers.
    }
  }, []);

  const detailsPanel = (
    <div className="space-y-3">
      <div className="rounded-lg border border-ink-700 bg-ink-750 p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="section-title">
            <MessageCircle size={14} className="text-accent-400" />
            微信初诊话术模板
          </h3>
          <button onClick={handleCopyTemplate} className="copy-btn shrink-0" type="button">
            {copyHint ? <><Check size={13} className="text-emerald-600" />已复制</> : <><Copy size={13} />一键复制</>}
          </button>
        </div>
        <div className="rounded-lg border border-ink-700 bg-white p-3 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
          {COPY_TEXT}
        </div>
      </div>

      <div className="rounded-lg border border-ink-700 bg-ink-750 p-3 space-y-3">
        <h3 className="section-title">
          <FileText size={14} className="text-accent-400" />
          结构化问诊录入
        </h3>
        <CaseDataForm ctx={ctx} />
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="premium-label text-[10px]">用户依恋类型</label>
            <select
              value={state.wechatInputs.userAttachment}
              onChange={(event) => setWeChatInputs({ userAttachment: event.target.value as AttachmentStyle })}
              className="premium-input cursor-pointer text-xs"
            >
              {ATTACHMENT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
          <div>
            <label className="premium-label text-[10px]">前任依恋类型</label>
            <select
              value={state.wechatInputs.exAttachment}
              onChange={(event) => setWeChatInputs({ exAttachment: event.target.value as AttachmentStyle })}
              className="premium-input cursor-pointer text-xs"
            >
              {ATTACHMENT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
        </div>
      </div>
      {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
    </div>
  );

  return (
    <div className="h-full overflow-y-auto scrollbar-thin">
      <WeChatChat ctx={ctx} onError={setError} detailsPanel={detailsPanel} />
    </div>
  );
}
