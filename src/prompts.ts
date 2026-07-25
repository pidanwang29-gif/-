import { AppState, PHONE_OBJECTIONS, UPGRADE_TRIGGERS, CONTACT_STATUS_OPTIONS } from './types';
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

function buildCustomerIntelligenceContext(s: AppState): string {
  const intelligence = s.customerIntelligence;
  const recentMemories = intelligence.memories.slice(-5);

  return [
    '【已有客户认知（仅作为分析上下文，不得把策略或建议当成客户事实）】',
    `基础情况：${intelligence.profile.basicSituation || '暂无'}`,
    `关系背景：${intelligence.profile.relationshipBackground || '暂无'}`,
    `当前情绪：${intelligence.currentState.emotion || '暂无'}`,
    `当前咨询阶段：${intelligence.currentState.consultationStage || '暂无'}`,
    `信任程度：${intelligence.currentState.trustLevel || '暂无'}`,
    `付费意向：${intelligence.currentState.paymentIntent || '暂无'}`,
    `当前风险：${intelligence.currentState.currentRisk || '暂无'}`,
    `核心问题：${intelligence.insights.coreProblem || '暂无'}`,
    `关系矛盾：${intelligence.insights.relationshipConflict || '暂无'}`,
    `心理需求：${intelligence.insights.psychologicalNeed || '暂无'}`,
    `行为模式：${intelligence.insights.behaviorPattern || '暂无'}`,
    '【最近阶段认知记录】',
    recentMemories.length > 0
      ? recentMemories.map((memory) => `[${memory.source}] ${memory.content}`).join('\n')
      : '暂无',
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

// ===== TAB 2: Phone =====

export function buildPhoneDiagnosisPrompt(s: AppState): string {
  return `${buildWeChatSummary(s)}

${buildPhoneSummary(s)}

${buildCustomerIntelligenceContext(s)}${buildRuleContext(s)}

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

${buildPhoneSummary(s)}

${buildCustomerIntelligenceContext(s)}${buildRuleContext(s)}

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

${buildCustomerIntelligenceContext(s)}

【任务】生成针对客户抗拒点【${obj}】的【见血封喉反驳词】。
用大字体脚本块输出，3层递进：
1. 【共情接住】1句
2. 【逻辑反转】1-2句
3. 【价值锁定+成交指令】1-2句
话术高段位、高智商、以成交为导向。绝不粗俗，绝不承诺100%挽回。总字数≤200字。`;
}

// ===== TAB 3: Tutor =====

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
