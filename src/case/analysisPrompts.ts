const EXTRACTION_FORMAT = `只输出一个 JSON 对象，不要输出 Markdown：
{"data":{"age":"","duration":"","breakupReason":"","fightTrigger":"","whoBrokeUp":"","breakupDays":"","actions":"","contactStatus":"normal|wechat_blocked|wechat_deleted|phone_blocked"},"identified":[""],"missing":[""],"nextQuestions":[""],"suggestedReply":""}
只填写原文中有明确依据的字段；无法确认的字段留空并放入 missing。`;

export function buildChatExtractionPrompt(chatText: string): string {
  return `【任务】仅解析下面的微信聊天记录，识别案件八问信息，不做情感诊断。
八问：双方年龄、恋爱时间、分手原因、经常争吵原因、谁提出分手、分手多久、已做挽回行为、联系状态。
同时给出待确认信息、下一步建议询问，以及一条自然的建议回复。
${EXTRACTION_FORMAT}

【聊天记录】
${chatText}`;
}

export function buildEssayExtractionPrompt(essay: string): string {
  return `【任务】仅解析下面的用户长文本，识别案件八问信息，不做情感诊断。
八问：双方年龄、恋爱时间、分手原因、经常争吵原因、谁提出分手、分手多久、已做挽回行为、联系状态。
同时给出待补充信息和建议继续询问的问题。suggestedReply 留空。
${EXTRACTION_FORMAT}

【用户长文本】
${essay}`;
}
