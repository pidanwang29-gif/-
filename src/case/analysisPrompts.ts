import { CaseData, CaseState, DecisionState } from '../types';

const EXTRACTION_FORMAT = `只输出一个 JSON 对象，不要输出 Markdown：
{"data":{"age":"","duration":"","breakupReason":"","fightTrigger":"","whoBrokeUp":"","breakupDays":"","actions":"","contactStatus":"normal|wechat_blocked|wechat_deleted|phone_blocked"},"identified":[""],"missing":[""],"nextQuestions":[""],"suggestedReply":""}
只填写原文中有明确依据的字段；无法确认的字段留空并放入 missing。`;

const CHAT_EXTRACTION_FORMAT = `只输出一个 JSON 对象，不要输出 Markdown：
{"data":{"age":"","duration":"","breakupReason":"","fightTrigger":"","whoBrokeUp":"","breakupDays":"","actions":"","contactStatus":"normal|wechat_blocked|wechat_deleted|phone_blocked"},"caseState":{"stage":"信息收集期|探需期|分析总结期|建立信任期|引导付费电话咨询期","stageCompletion":0,"coreGoal":"","primaryRisk":"","coreProblem":"","primaryConflict":"","customerEmotion":"","customerNeed":"","mentorTrust":"","analysisAcceptance":"","paymentIntent":"","canAdvance":false,"progressed":false,"majorChange":false},"decisionState":{"stage":"陌生|开始倾诉|认可分析|认可导师|相信导师能解决|愿意电话咨询|愿意成交","nextGoal":"","progressed":false,"majorChange":false},"consultationStage":{"stage":"信息收集期|探需期|分析总结期|建立信任期|引导付费电话咨询期","basis":"","coreGoal":"","nextAction":"","nextQuestionOrStatement":"","avoid":""},"customerSummary":"","suggestedReply":""}
只填写聊天记录中有明确依据的八问 data 字段，无法确认的字段留空。
caseState.stage 与 consultationStage.stage 必须一致，并且只能从五个阶段中选择一个。
stageCompletion 是 0～100 的整数，表示当前阶段内部完成度，不是成交率或挽回成功率。
canAdvance 表示当前阶段是否已具备进入下一阶段的条件。
caseState.progressed 与 decisionState.progressed 分别表示本次聊天是否推动了对应状态；majorChange 仅在聊天出现足以改变案件方向的重大变化时为 true。`;

export function buildChatExtractionPrompt(
  chatText: string,
  latestChatText: string,
  caseData: CaseData,
  caseState: CaseState,
  decisionState: DecisionState
): string {
  return `【最终目标】帮助导师完成客户咨询，并最终帮助客户成功挽回关系。

【任务】完整阅读并综合分析下面的全部微信聊天记录。不能只依据最后一条或最后几条消息。结合完整上下文输出三个职责独立、互不重复且随咨询进展动态变化的模块。

【案件连续性】
1. 必须先读取下方“已有 Case State”，在它的基础上更新案件，禁止每次重新定义案件。
2. 即使已有 Case State，也必须重新完整阅读全部聊天记录，不能忽略聊天事实。
3. 没有重大变化时，应保持当前阶段并继续推进，不得退回更早阶段。
4. 只有当前阶段具备进入条件时才能进入紧邻的下一阶段，不得跳阶段。
5. stageCompletion 只衡量当前阶段内部任务完成程度，禁止解释为成交率或挽回成功率。
6. coreGoal、primaryRisk、coreProblem、primaryConflict 必须基于最新完整聊天动态更新。
7. 持续维护客户当前情绪、当前需求、对导师信任、对分析接受程度和付费意向；没有明确变化时保持已有判断。

【Decision State｜后台决策进程】
1. 独立判断客户决策阶段：陌生、开始倾诉、认可分析、认可导师、相信导师能解决、愿意电话咨询、愿意成交。
2. 必须读取已有 Decision State，在原状态基础上更新，不得每次重新开始。
3. 没有推动时保持原阶段；有推动时只能进入相邻下一阶段，不得跳级。
4. 没有重大变化时不得回退。
5. nextGoal 是推动客户进入紧邻下一决策阶段的具体目标。

【模块一：咨询阶段判断｜导师内部参考】
1. consultationStage.stage 只能选择一个：信息收集期、探需期、分析总结期、建立信任期、引导付费电话咨询期。
2. basis：结合完整聊天记录说明判断依据。
3. coreGoal：当前阶段的唯一核心目标。
4. nextAction：导师下一步最应该采取的咨询动作。
5. nextQuestionOrStatement：导师下一步最应该问什么或说什么。
6. avoid：当前阶段不要说的内容及需要避免的行为。
7. 不允许机械推进流程，不允许为了补八问而破坏正常咨询节奏。

【模块二：客户情况总结话术｜导师直接发给客户】
1. customerSummary 不是 AI 分析报告，也不是写给导师看的内部备注。
2. 站在专业情感分析师角度，一针见血指出客户真正的问题、为什么走到今天，以及最大的沟通、思维或行为误区。
3. 内容必须具体贴合完整聊天，让客户产生“老师真的看懂我了”的感受，并建立专业感和信任感。
4. 禁止出现“AI分析”“系统判断”“根据系统”等表达。
5. 严格控制在 100～200 个汉字，语言自然、专业、易懂，可直接复制发送。

【模块三：建议回复｜导师发给客户】
1. suggestedReply 是导师下一条发给客户的话，不是客户发给前任的话。
2. 必须同时依据 consultationStage 和 Decision State 生成，并符合导师和客户当前完整聊天语境。
3. 信息收集期：自然获取真正关键的信息；探需期：继续挖掘客户真实需求；分析总结期：建立专业认知；建立信任期：提升客户信任感；引导付费电话咨询期：自然引导预约电话咨询，禁止生硬推销。
4. 只输出一条最合适的话，语言自然、专业、有共情，可直接复制发送。

【整体约束】
1. 所有判断始终围绕帮助客户成功挽回关系展开。
2. 八问仅作为辅助分析工具，不得机械补问。
3. 三个模块职责必须明确，不得互相重复或套用固定模板。
4. 必须根据全部聊天进展动态判断，不得固定输出同一阶段或同一种话术。

${CHAT_EXTRACTION_FORMAT}

【聊天记录】
${chatText}

【上次分析后新增或纠正的聊天】
${latestChatText}

【八问辅助信息】
${JSON.stringify(caseData)}

【已有 Case State】
${JSON.stringify(caseState)}

【已有 Decision State】
${JSON.stringify(decisionState)}`;
}

export function buildEssayExtractionPrompt(essay: string): string {
  return `【任务】仅解析下面的用户长文本，识别案件八问信息，不做情感诊断。
八问：双方年龄、恋爱时间、分手原因、经常争吵原因、谁提出分手、分手多久、已做挽回行为、联系状态。
同时给出待补充信息和建议继续询问的问题。suggestedReply 留空。
${EXTRACTION_FORMAT}

【用户长文本】
${essay}`;
}
