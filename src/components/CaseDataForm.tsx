import { AppContext } from '../state';
import { CONTACT_STATUS_OPTIONS, ContactStatus } from '../types';

const FIELDS = [
  { key: 'age', label: '1. 双方年龄', placeholder: '例如：男28，女26' },
  { key: 'duration', label: '2. 在一起时间', placeholder: '例如：2年半' },
  { key: 'breakupReason', label: '3. 分手核心原因', placeholder: '例如：性格不合、父母反对' },
  { key: 'fightTrigger', label: '4. 吵架导火索与频次', placeholder: '例如：回消息慢、家务、前任问题...' },
  { key: 'whoBrokeUp', label: '5. 谁主动提的分手', placeholder: '例如：男方提的' },
  { key: 'breakupDays', label: '6. 分手天数/时间', placeholder: '例如：分手12天' },
  { key: 'actions', label: '7. 已做的挽回动作', placeholder: '例如：送礼物、写长文、微信轰炸' },
] as const;

export default function CaseDataForm({ ctx }: { ctx: AppContext }) {
  const { state, setCaseData } = ctx;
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
    </>
  );
}
