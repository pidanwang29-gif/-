import { AppState, PHONE_OBJECTIONS, TUTOR_PHASES, UPGRADE_TRIGGERS, CONTACT_STATUS_OPTIONS } from './types';
import { evaluateRules, getAttachmentLabel, getPhysicalLeverageLabel, getSocialBondsLabel } from './rules';

function buildWeChatSummary(s: AppState): string {
  const w = s.wechatInputs;
  const contactLabel = CONTACT_STATUS_OPTIONS.find((o) => o.value === w.contactStatus)?.label || '未填';
  return [
    `【微信端线索】`,
    `1. 年龄：${w.age || '未填'}`,
    `2. 时长：${w.duration || '未填'}`,
    `3. 分手原因：${w.breakupReason || '未填'}`,
    `4. 吵架导火索：${w.fightTrigger || '未填'}`,
    `5. 谁提的分手：${w.whoBrokeUp || '未填'}`,
    `6. 分手天数：${w.breakupDays || '未填'}`,
    `7. 已做挽回动作：${w.actions || '未填'}`,
    `8. 联系方式状态：${contactLabel}`,
    `用户依恋类型：${getAttachmentLabel(w.userAttachment)}`,
    `前任依恋类型：${getAttachmentLabel(w.exAttachment)}`,
    `9. 细节补充：${w.details || '未填'}`,
  ].join('\n');
}

function buildPhoneSummary(s: AppState): string {
  const p = s.phoneInputs;
  return [
    `【电话端线索】`,
    `9. 相处模式：${p.interactionMode || '未填'}`,
    `10. 最后稻草：${p.coreConflict || '未填'}`,
    `11. 前任性格：${p.exPersonality || '未填'}`,
    `12. 利益纽带：${p.interestTies || '未填'}`,
    `13. 通话突发细节：${p.liveDetails || '未填'}`,
  ].join('\n');
}

function buildRuleContext(s: AppState): string {
  const rules = evaluateRules(s);
  const parts: string[] = [];
  if (rules.strategyOverride) {
    parts.push(`【决策树规则上下文】\n${rules.strategyOverride}`);
  }
  if (rules.riskOverride) {
    parts.push(`【四重风控系统】\n${rules.riskOverride}`);
  }
  return parts.length > 0 ? '\n' + parts.join('\n\n') + '\n' : '';
}

function buildTutorInputs(s: AppState): string {
  const t = s.tutorInputs;
  return [
    `【实战操盘输入】`,
    `物理抓手：${getPhysicalLeverageLabel(t.physicalLeverage)}`,
    `抓手描述：${t.leverageDetail || '未填'}`,
    `社交纽带：${getSocialBondsLabel(t.socialBonds)}`,
    `心理心锚：${t.psychologicalAnchors || '未填'}`,
    `学员已发送：${t.clientAction || '未填'}`,
    `前任最新回复：${t.exLatestResponse || '未填'}`,
    `历史日志：${t.historyLog || '未填'}`,
  ].join('\n');
}

// ===== TAB 1: WeChat =====

export function buildWeChatPersonalityPrompt(s: AppState): string {
  const w = s.wechatInputs;
  return `【任务】生成【双向依恋人格磁场排异深度解析】。
用户依恋类型：${getAttachmentLabel(w.userAttachment)}
前任依恋类型：${getAttachmentLabel(w.exAttachment)}

基于双方依恋类型的碰撞，深度解析关系中的磁场排异反应。
要求：
1. 用精炼子弹头，关键词【】加粗。
2. 解析两种依恋类型如何在关系中制造"推拉死循环"或"追逃模式"。
3. 指出这种组合的核心脆弱点（1-2条）。
4. 绝不使用低俗俚语或学术黑话。总字数≤200字。`;
}

export function buildWeChatDiagnosisPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}${buildRuleContext(s)}

【任务】生成【专家评估：情感核心死因复盘】。
以权威"关系外科医生"的口吻，一针见血地剖析关系结构性缺陷。
要求：
1. 子弹头，关键词【】加粗。
2. 2-3条核心死因，每条1行，专业但易懂（例："你在关系中的高频情绪索取，已系统性地透支了对方的情感储备"）。
3. 结尾给出【紧急度评分：X/10】并一句话说明为何需要立即专业介入。
4. 绝不承诺100%挽回。总字数≤200字。`;
}

export function buildWeChatHookScriptPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}${buildRuleContext(s)}

【任务】生成【专业初诊·微信破冰/预约通话话术】。
⚠️ 本卡片话术为导师发给客户用于预约通话使用，而非发给前任！
以权威情感医生的姿态，引导客户预约60分钟深度电话诊断。
铁律：
1. 绝无占位符，可直接复制发送。
2. 必须指出客户当前的挽回行为正在"加重对方的防备机制"，需要立刻暂停低价值试探。
3. 以专业、笃定、有同理心的语气引导预约60分钟电话。
4. 分2-3段，每段1-2句。绝不粗俗，绝不承诺100%挽回。总字数≤200字。`;
}

export function buildWeChatDefensePrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}${buildRuleContext(s)}

【任务】生成【初诊抗拒点防守策略表】。
用两列表格输出，处理客户拒绝电话的常见抗拒：
- "为什么不能直接微信聊？"
- "我还没准备好打电话"
- "我再考虑考虑"
格式：【客户抗拒】→ 【顾问权威回应】
每条回应1-2句，权威、有逻辑、让人无法拒绝。总字数≤200字。`;
}

// ===== TAB 2: Phone =====

export function buildPhoneDiagnosisPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}${buildRuleContext(s)}

【任务】生成【深度研判：情感供需链断裂点分析】。
以权威临床口吻，分析客户当前应对策略为何导致"反应性回避"。
要求：
1. 子弹头，关键词【】加粗。
2. 2-3条核心断裂点，每条1行。
3. 结尾一句话总结：为何必须依靠系统性专业干预。
4. 绝不粗俗，绝不承诺100%挽回。总字数≤200字。`;
}

export function buildPhoneRhythmPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}${buildRuleContext(s)}

【任务】生成【🔥 60分钟夺魂通话销售节奏表与高姿态推拉式逼单】。
这是销售对客户说的话术。严格按时间段输出：

【0-10分钟·建立信任与防线瓦解】
2-3句可直接说的话术，安抚焦虑客户，建立权威形象。

【10-25分钟·伤口刨析与残酷逼问】
3条锋利拷问句，击碎客户对自己方法的信心。

【25-40分钟·机制降维与方案植入】
2-3句讲解机构的系统性方法论。

【40-55分钟·高姿态推拉式筛选逼单】
必须严格输出以下筛选逼单话术（可微调措辞但保留核心逻辑）：
"我丑话说在前面。我们机构非常爱惜口碑，不接必死单，也不接配合度差、指望躺赢的巨婴。我需要问你三个筛选问题，你考虑清楚，如果你能做到，我们再签约：
第一，服务期间，你能否彻底把嘴闭上，停止所有自残式的卑微联系和暗中窥探？
第二，挽回是一场反人性的心理战，你能不能按时执行导师的定制指令，即便它在短时间内违背了你的感性直觉？
第三，我们不提供'必定复合'的口头保证，而是通过科学干预将概率最大化。你能否调整好心态，脚踏实地跟我们配合？
做不到的话，哪怕你交双倍费用，我们也不会接这个案子。"

【55-60分钟·锁定成交】
2句收尾成交指令。绝不承诺100%挽回。总字数≤500字。`;
}

export function buildPhoneObjectionPrompt(s: AppState, objectionKey: string): string {
  const obj = PHONE_OBJECTIONS[objectionKey] || '通用抗拒';
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

【任务】生成针对客户抗拒点【${obj}】的【见血封喉反驳词】。
用大字体脚本块输出，3层递进：
1. 【共情接住】1句
2. 【逻辑反转】1-2句
3. 【价值锁定+成交指令】1-2句
话术高段位、高智商、以成交为导向。绝不粗俗，绝不承诺100%挽回。总字数≤200字。`;
}

// ===== TAB 3: Tutor =====

export function buildTutorFrameworkPrompt(s: AppState): string {
  const rules = evaluateRules(s);
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildTutorInputs(s)}
执行阶段：${TUTOR_PHASES[s.tutorInputs.activePhase] || s.tutorInputs.activePhase}
${rules.strategyOverride}
${rules.riskOverride}

【任务】生成【🎯核心操盘框架与落地手法】。
以权威情感医生的笃定感，给出核心操盘方向。必须严格遵守上方决策树规则与风控系统。
要求：
1. 【核心操盘框架】：根据联系方式状态、物理抓手、社交纽带和规则选择框架（如战略性降温框架/弱联系重建框架/高价值重建吸引框架/高姿态退位框架/利益重组谈判框架）。
2. 【落地手法】：明确说"严格断联X天"或"弱联系每3天一次"或"暗线复联加回"等，给出专业依据。
3. 若RULE A激活（拉黑/删除），必须输出3条加回话术模板：①借物归还公事借口 ②学业工作必要求助 ③终结性告别加回。
4. 若熔断锁激活，必须声明"72小时绝对冷冻期"。
5. 绝不粗俗，绝不承诺100%挽回。总字数≤250字。`;
}

export function buildTutorAnalysisPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildTutorInputs(s)}
${buildRuleContext(s)}

【任务】生成【局势研判：前任心理潜台词脱水与危机窗口拦截】。
用三列对比框输出：
【前任说的话/做的事】→ 【真实心理动机】→ 【应对行动窗口】
列3-4条，每条1行。用去水分解读，解码真实防御机制。总字数≤250字。`;
}

export function buildTutorGroupScriptPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildTutorInputs(s)}
${buildRuleContext(s)}

【任务】生成【导师立规矩与即时价值对冲补偿】。
导师发到VIP服务群的话术，维持绝对权威、安抚客户恐慌、强控客户不要私自行动。
生成2-3条可直接复制的群发话术，分别用于：
1. 客户想私自联系前任时
2. 客户质疑为何要降温时
3. 客户看到前任动态情绪崩溃时
语气：权威、专业、有同理心的压迫感。绝不粗俗。总字数≤200字。`;
}

export function buildTutorSevenDayPrompt(s: AppState): string {
  const rules = evaluateRules(s);
  let dayRules = '';
  if (rules.circuitBreaker) {
    dayRules = '【熔断锁激活】7天排期表强制清空，72小时绝对冷冻期，禁止任何前端撩拨动作。';
  } else if (rules.ruleA) {
    dayRules = '【Day 2-10特殊规则·RULE A】联系方式被拉黑/删除，禁止发朋友圈，必须输出暗线复联加回路线图。';
  } else if (rules.ruleC) {
    dayRules = '【Day 1-7特殊规则·RULE C】假性分手，禁止断联冷冻，必须输出高情绪浓度带台阶破冰话术。';
  } else if (rules.debtPersona) {
    dayRules = '【债务锁激活】朋友圈严禁露富，主打踏实务实劳作形象。';
  } else {
    dayRules = '【Day 2-10标准规则】联系方式正常，输出人设重塑与朋友圈建设排期。';
  }

  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildTutorInputs(s)}
执行阶段：${TUTOR_PHASES[s.tutorInputs.activePhase] || s.tutorInputs.activePhase}
${dayRules}
${rules.strategyOverride}
${rules.riskOverride}

【任务】生成【手把手带练：定制化7天破冰破局排期】。
逐日输出Day1到Day7，每天包含：
- 【动作】1行（若RULE A激活则输出暗线复联动作而非发朋友圈；若RULE C激活则输出破冰话术而非断联；若熔断锁激活则全部标记为"绝对冷冻"）
- 【朋友圈文案】（若RULE A激活则替换为加回话术练习；若债务锁激活则输出务实劳作文案）
- 【禁忌】今天绝不能做的低价值行为
用清晰的日期列表格式。总字数≤350字。`;
}

export function buildTutorProxyRepliesPrompt(s: AppState): string {
  const rules = evaluateRules(s);
  let replyRules = '';
  if (rules.circuitBreaker) {
    replyRules = '【熔断锁激活】代聊话术切换为"明白，昨晚确实是我情绪过激给你带来困扰了，非常抱歉。我会尊重你的决定，后续绝不会打扰你的工作和生活。"';
  } else if (rules.ruleD) {
    replyRules = '【RULE D·回避型代聊规则】必须输出3条猫咪式低压代聊话术，禁止追问（如"在吗""忙吗"）：①纯客观分享+主动安全掐断 ②尊重边界极低频试探 ③框架推拉否定。';
  } else if (rules.ruleA) {
    replyRules = '【RULE A·拉黑状态代聊规则】联系方式被拉黑，代聊选项改为3条加回话术：①借物归还 ②学业工作求助 ③终结性告别加回。';
  } else if (rules.anchorShield) {
    replyRules = '【心锚锁激活】前任回复≤5字，代聊话术切换为极高框架高冷姿态，禁止任何情感暴露。';
  } else {
    replyRules = '【标准代聊规则】输出3条定制回复：①稳妥试探型 ②情绪推拉型 ③高位反转型。';
  }

  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildTutorInputs(s)}
${replyRules}
${rules.strategyOverride}
${rules.riskOverride}

【任务】生成【实时代聊聊天/复联申请决策伞】。
基于今日前任动态，结合前任性格与上方规则，生成3条定制回复选项。
每条含：可直接复制的话术+预期反应1句。用自然、专业的口语中文。绝不粗俗。总字数≤250字。`;
}

export function buildTutorEmergencyPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildTutorInputs(s)}
${buildRuleContext(s)}

【任务】生成【⚠️ 客户私自破戒/作死·紧急擦屁股方案】。
客户在服务期间私自联系了前任或做了低价值行为，导师需要立刻给出止损话术。
要求：
1. 安抚客户情绪但严厉指出破戒后果。
2. 给出2-3条止损话术（导师发给客户）。
3. 给出1条"如果前任已经回复"的应对指令。
4. 语气：严厉但有关怀，像一位医生在管束不听话的患者。绝不粗俗。总字数≤200字。`;
}

// ===== TAB 4: Upgrade =====

export function buildUpgradeValueScriptPrompt(s: AppState): string {
  const trigger = s.upgradeInputs.trigger
    ? UPGRADE_TRIGGERS[s.upgradeInputs.trigger] || s.upgradeInputs.trigger
    : '通用升级';
  const resistanceLog = s.upgradeInputs.resistanceLog || '无';
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

升级触发：${trigger}
客户反水/质疑日志：${resistanceLog}
${buildRuleContext(s)}

【任务】生成【高溢价升级：价值重塑勾子话术】。
软性引导客户升级套餐。2-3段，通过"案例+机制+稀缺"重塑高阶价值认知。
若客户有反水/质疑信号（如"割韭菜""拖延时间"），话术必须切换为"主动剥夺服务"模式：通过瞬间终止合同、放大二次作死反噬恐惧，实现框架绝对碾压与续费反扑。
绝不承诺100%挽回。可直接复制。总字数≤200字。`;
}

export function buildUpgradeCrisisPrompt(s: AppState): string {
  const trigger = s.upgradeInputs.trigger
    ? UPGRADE_TRIGGERS[s.upgradeInputs.trigger] || s.upgradeInputs.trigger
    : '通用升级';
  const resistanceLog = s.upgradeInputs.resistanceLog || '无';
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

升级触发：${trigger}
客户反水/质疑日志：${resistanceLog}
${buildRuleContext(s)}

【任务】生成【突发危机节点紧急加码公关脚本】。
1. 制造"窗口期"紧迫感
2. 强调高阶套餐独有应对能力
3. 明确"现在升级"行动指令
若客户有反水信号，脚本必须包含"主动剥夺服务"逼单话术："既然你觉得我们在拖延时间割韭菜，那这周服务到期后咱们直接终止合同...但你属于典型的焦虑型依恋，极易因为情绪失控发生二次反噬，如果由于你自己操作变形导致彻底锁死，我们后续将不再承接你的任何复盘申请。"
可直接复制，无占位符。绝不承诺100%挽回。总字数≤200字。`;
}

// ===== Smart Personality Analysis =====

export function buildPersonalityAnalysisPrompt(s: AppState): string {
  const w = s.wechatInputs;
  const text = `${w.details} ${w.breakupReason} ${w.fightTrigger} ${w.actions} ${w.whoBrokeUp}`;
  return `【任务】基于以下客户案情文本，研判用户和前任的依恋类型。

案情文本：
${text || '（无文本，请返回空结果）'}

要求：
1. 分析文本中的行为模式，研判【用户依恋类型】和【前任依恋类型】。
2. 依恋类型只能从以下选择：焦虑型依恋、安全型依恋、回避型依恋、恐惧型依恋。
3. 严格按以下JSON格式输出，不要输出任何其他内容：
{"userAttachment":"anxious或secure或avoidant或fearful","exAttachment":"anxious或secure或avoidant或fearful","reasoning":"一句话研判依据"}
4. 如果文本不足以判断，返回：{"userAttachment":"","exAttachment":"","reasoning":"信息不足，建议手动选择"}`;
}
