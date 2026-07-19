import { AnalysisResult } from '../types';

export default function AnalysisPanel({ result, chat = false }: { result: AnalysisResult; chat?: boolean }) {
  const blocks = [
    ['已识别', result.identified],
    [chat ? '待确认' : '待补充', result.missing],
    [chat ? '下一步建议' : '建议继续询问', result.nextQuestions],
  ] as const;
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-750 p-3 space-y-2 text-xs">
      {blocks.map(([title, items]) => (
        <div key={title}>
          <p className="font-bold text-accent-600">【{title}】</p>
          <p className="text-ink-300 mt-0.5 whitespace-pre-wrap">{items.length ? items.join('；') : '无'}</p>
        </div>
      ))}
      {chat && (
        <div>
          <p className="font-bold text-accent-600">【建议回复】</p>
          <p className="text-ink-300 mt-0.5 whitespace-pre-wrap">{result.suggestedReply || '暂无'}</p>
        </div>
      )}
    </div>
  );
}
