import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { AppContext } from '../state';
import { CONTACT_STATUS_OPTIONS, ContactStatus } from '../types';
import { CASE_FIELD_KEYS, CASE_FIELD_LABELS } from '../case/CaseData';

const FIELDS = [
  { key: 'age', label: '1. 双方年龄', placeholder: '例如：男28，女26' },
  { key: 'duration', label: '2. 在一起时间', placeholder: '例如：2年半' },
  { key: 'breakupReason', label: '3. 分手核心原因', placeholder: '例如：性格不合、父母反对' },
  { key: 'fightTrigger', label: '4. 吵架导火索与频次', placeholder: '例如：回消息慢、家务、前任问题...' },
  { key: 'whoBrokeUp', label: '5. 谁主动提的分手', placeholder: '例如：客户提出、前任提出' },
  { key: 'breakupDays', label: '6. 分手天数/时间', placeholder: '例如：分手12天' },
  { key: 'actions', label: '7. 已做的挽回动作', placeholder: '例如：送礼物、写长文、微信轰炸' },
] as const;

export default function CaseDataForm({ ctx }: { ctx: AppContext }) {
  const {
    state,
    setCaseData,
    confirmAiEightQuestionCandidate,
    editAiEightQuestionCandidate,
    discardAiEightQuestionCandidate,
  } = ctx;
  const [editingField, setEditingField] = useState<(typeof CASE_FIELD_KEYS)[number] | null>(null);
  const [editValue, setEditValue] = useState('');
  const aiCandidates = CASE_FIELD_KEYS.flatMap((field) => {
    const candidate = state.eightQuestionState.candidates[field];
    return candidate && state.eightQuestionState.fields[field] !== 'confirmed' ? [candidate] : [];
  });

  const beginEdit = (field: (typeof CASE_FIELD_KEYS)[number], value: string) => {
    setEditingField(field);
    setEditValue(value);
  };

  const saveEdit = () => {
    if (!editingField || !editValue.trim()) return;
    editAiEightQuestionCandidate(editingField, editValue);
    setEditingField(null);
    setEditValue('');
  };

  const cancelEdit = () => {
    setEditingField(null);
    setEditValue('');
  };

  return (
    <>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {FIELDS.map((field) => (
          <div key={field.key}>
            <label className="premium-label text-[11px]">{field.label}</label>
            <input
              type="text"
              value={state.caseData[field.key]}
              onChange={(event) => setCaseData({ [field.key]: event.target.value })}
              placeholder={field.placeholder}
              className="premium-input text-xs bg-white text-slate-900 placeholder:text-slate-500 border-slate-300 focus:border-orange-600"
            />
          </div>
        ))}
      </div>
      <div>
        <label className="premium-label text-[11px]">8. 当前联系方式状态</label>
        <select
          value={state.caseData.contactStatus}
          onChange={(event) => setCaseData({ contactStatus: event.target.value as ContactStatus })}
          className="premium-input cursor-pointer text-xs bg-white text-slate-900 border-slate-300 hover:border-slate-400 focus:border-orange-600 disabled:bg-slate-100 disabled:text-slate-400"
        >
          {CONTACT_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      {aiCandidates.length > 0 && (
        <section className="mt-3 border-t border-orange-200 pt-3" aria-label="AI识别候选">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900">AI识别候选</h3>
            <span className="text-[11px] text-slate-500">确认后写入正式资料</span>
          </div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {aiCandidates.map((candidate) => {
              const editing = editingField === candidate.field;
              return (
                <div key={candidate.field} className="py-2.5">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-semibold text-slate-800">{CASE_FIELD_LABELS[candidate.field]}</span>
                    <span className="rounded bg-orange-50 px-1.5 py-0.5 font-medium text-orange-700">来源 AI</span>
                  </div>
                  {editing ? (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        value={editValue}
                        onChange={(event) => setEditValue(event.target.value)}
                        className="premium-input min-w-0 flex-1 bg-white text-xs text-slate-900"
                        aria-label={`修改${CASE_FIELD_LABELS[candidate.field]}候选内容`}
                      />
                      <button
                        type="button"
                        onClick={saveEdit}
                        disabled={!editValue.trim()}
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[11px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                        title="保存修改"
                      >
                        <Check size={13} />保存
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 px-2.5 text-[11px] font-medium text-slate-700"
                        title="取消修改"
                      >
                        <X size={13} />取消
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-700">{candidate.value}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => confirmAiEightQuestionCandidate(candidate.field)}
                          className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-medium text-white hover:bg-emerald-700"
                          title="确认并写入正式资料"
                        >
                          <Check size={13} />确认
                        </button>
                        <button
                          type="button"
                          onClick={() => beginEdit(candidate.field, candidate.value)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          title="修改AI识别内容"
                        >
                          <Pencil size={13} />修改
                        </button>
                        <button
                          type="button"
                          onClick={() => discardAiEightQuestionCandidate(candidate.field)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-50"
                          title="拒绝并删除该候选"
                        >
                          <X size={13} />拒绝
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
