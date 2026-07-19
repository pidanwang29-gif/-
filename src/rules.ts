import { AppState, ContactStatus, AttachmentStyle, PhysicalLeverage, SocialBonds } from './types';

export interface RuleResult {
  ruleA: boolean;
  ruleB: boolean;
  ruleC: boolean;
  ruleD: boolean;
  ruleE: boolean;
  alerts: string[];
  strategyOverride: string;
  // Four-layer risk control
  circuitBreaker: boolean;
  debtPersona: boolean;
  anchorShield: boolean;
  counterSales: boolean;
  pathBlocked: boolean;
  riskAlerts: string[];
  riskOverride: string;
}

const BLOCKED_STATUSES: ContactStatus[] = ['wechat_blocked', 'wechat_deleted', 'phone_blocked'];

const NEW_PARTNER_KEYWORDS = ['新欢', '新恋情', '无缝衔接', '有了新对象', '新女朋友', '新男朋友'];

const OBSTACLE_KEYWORDS = ['负债', '彩礼', '买房', '出轨', '父母反对', '家庭反对', '欠债', '贷款'];

const CIRCUIT_BREAKER_KEYWORDS = ['报警', '自残', '跳楼', '警察', '堵人', '110', '律师函', '人身安全'];

const COUNTER_SALES_KEYWORDS = ['割韭菜', '拖延时间', '骗人', '骗子', '退款', '没用'];

function parseBreakupDays(daysStr: string): number {
  const match = daysStr.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : -1;
}

function isFrequentFighting(fightStr: string): boolean {
  const freqKeywords = ['经常', '频繁', '总是', '每次', '动不动', '天天'];
  return freqKeywords.some((k) => fightStr.includes(k));
}

export function evaluateRules(state: AppState): RuleResult {
  const w = { ...state.wechatInputs, ...state.caseData };
  const t = state.tutorInputs;
  const u = state.upgradeInputs;
  const alerts: string[] = [];
  let strategyOverride = '';

  // RULE A: Blacklist & Contact Severance Barrier
  const ruleA = BLOCKED_STATUSES.includes(w.contactStatus);
  if (ruleA) {
    const statusLabel =
      w.contactStatus === 'wechat_blocked'
        ? '微信被拉黑'
        : w.contactStatus === 'wechat_deleted'
          ? '微信被删除'
          : '电话拒接/全网拉黑';
    alerts.push(
      `⚠️ 前任已实施防御性${statusLabel}。严禁进行任何直接展示类的发朋友圈或主动弱复联！`
    );
    strategyOverride += '【RULE A 已激活·拉黑/删除红线】Day 1-10 禁止发朋友圈与主动弱复联，切换为暗线复联/加回微信策略。必须输出3条加回话术模板（借物归还、学业工作求助、终结性告别加回）。\n';
  }

  // RULE B: Rebound/New Partner Filter
  const allText = `${w.details} ${w.breakupReason} ${w.actions} ${t.latestExActivity}`;
  const ruleB = NEW_PARTNER_KEYWORDS.some((k) => allText.includes(k));
  if (ruleB) {
    alerts.push(
      '⚠️ 检测到新欢/无缝衔接信号。严禁任何攻击性展示、炫耀或嫉妒诱导行为。策略切换为高姿态退位与防御卸载。'
    );
    strategyOverride += '【RULE B 已激活·新欢分流】禁止炫耀/嫉妒诱导，切换为高姿态退位策略（如"祝你们幸福，翻篇了"），降低防御让新关系自然衰减。\n';
  }

  // RULE C: False Breakup vs True Core Collapse
  const days = parseBreakupDays(w.breakupDays);
  const frequent = isFrequentFighting(w.fightTrigger);
  const ruleC = days >= 0 && days < 3 && frequent && w.contactStatus === 'normal';
  if (ruleC) {
    alerts.push(
      '⚠️ 检测到强烈的假性分手信号。严禁断联冷冻，否则假分手容易坐实！'
    );
    strategyOverride += '【RULE C 已激活·假性分手】Day 1-7 禁止断联冷冻，切换为高情绪浓度带台阶破冰策略。\n';
  }

  // RULE D: Avoidant Attachment Shielding
  const ruleD = w.exAttachment === 'avoidant';
  if (ruleD) {
    alerts.push(
      '⚠️ 前任判定为回避型依恋。代聊决策伞必须执行猫咪式低压代聊，禁止追问式沟通（如"在吗""忙吗"）。'
    );
    strategyOverride += '【RULE D 已激活·回避型防御】代聊决策伞必须输出3条低压无义务话术：纯客观分享+主动安全掐断、尊重边界极低频试探、框架推拉否定。禁止任何追问。\n';
  }

  // RULE E: Real-World Obstacle Filter
  const ruleE = OBSTACLE_KEYWORDS.some((k) => allText.includes(k));
  if (ruleE) {
    alerts.push(
      '⚠️ 检测到现实利益硬伤（负债/彩礼/买房/出轨/父母反对）。纯文字情感沟通降级，优先输出利益重组与筹码谈判沙盘。'
    );
    strategyOverride += '【RULE E 已激活·现实利益门阀】减少纯情感话术，优先输出利益重组与筹码谈判沙盘。\n';
  }

  // ===== Four-Layer Risk Control System =====
  const riskAlerts: string[] = [];
  let riskOverride = '';

  // Lock 1: Circuit Breaker (extreme alert — police/self-harm/stalking)
  const circuitBreaker = CIRCUIT_BREAKER_KEYWORDS.some(
    (k) => t.exLatestResponse.includes(k) || t.latestExActivity.includes(k) || t.clientAction.includes(k)
  );
  if (circuitBreaker) {
    riskAlerts.push(
      '🚨 【特级风控熔断】：检测到司法、报警或人身安全等高危红线词汇！系统判定前任的抵触情绪已飙升至最高防卫层级，一切既定朋友圈铺设、微信代聊计划瞬间降维作废，全盘切入绝对冷冻期。'
    );
    riskOverride += '【熔断锁已激活】72小时内属于司法/人身绝对防御期，禁止任何前端形式的撩拨动作。7天排期表强制清空。代聊话术切换为"明白，昨晚确实是我情绪过激给你带来困扰了，非常抱歉。我会尊重你的决定，后续绝不会打扰你的工作和生活。"\n';
  }

  // Lock 2: Debt Persona Track (financial entanglement)
  const debtPersona =
    t.physicalLeverage === 'debt' ||
    t.leverageDetail.includes('欠钱') ||
    t.leverageDetail.includes('还钱') ||
    /\d+万/.test(t.leverageDetail);
  if (debtPersona) {
    riskAlerts.push(
      '⚠️ 【债务人人设对冲机制已激活】：存在显性财务纠葛。前任目前对学员存在极强的防御性仇富或欺骗心理。未来朋友圈严禁露富，主打踏实务实劳作形象。'
    );
    riskOverride += '【债务锁已激活】朋友圈严禁露富，主打踏实务实劳作形象。代聊话术切换为公事公办模式。\n';
  }

  // Lock 3: Anchor Shield (low-energy response ≤5 chars)
  const anchorShield = t.exLatestResponse.length > 0 && t.exLatestResponse.length <= 5;
  if (anchorShield) {
    riskAlerts.push(
      '❄️ 【极寒冷暴力对冲】：前任当前回复仅有' + t.exLatestResponse.length + '字。潜台词是"别来烦我，多说一个字都是浪费"。系统已将正面心锚强行封锁，此阶段若暴露情感直接出局。'
    );
    riskOverride += '【心锚锁已激活】正面心锚/专属昵称已被系统封锁，代聊话术切换为极高框架高冷姿态，禁止任何情感暴露。\n';
  }

  // Lock 4: Counter-Sales Shield (client resistance/defection)
  const counterSales = COUNTER_SALES_KEYWORDS.some((k) => u.resistanceLog.includes(k));
  if (counterSales) {
    riskAlerts.push(
      '🛡️ 【降维极速逼单盾全面升空】：检测到客户反水/质疑信号。系统已激活反反水防御矩阵，建议主动剥夺服务以反转框架。'
    );
    riskOverride += '【反销售锁已激活】升级话术切换为"主动剥夺服务"模式：通过瞬间终止合同、放大二次作死反噬恐惧，实现框架绝对碾压与续费反扑。\n';
  }

  // Path blocked check
  const pathBlocked = w.contactStatus !== 'normal';

  return {
    ruleA,
    ruleB,
    ruleC,
    ruleD,
    ruleE,
    alerts,
    strategyOverride: strategyOverride.trim(),
    circuitBreaker,
    debtPersona,
    anchorShield,
    counterSales,
    pathBlocked,
    riskAlerts,
    riskOverride: riskOverride.trim(),
  };
}

export function getAttachmentLabel(style: AttachmentStyle): string {
  const labels: Record<string, string> = {
    anxious: '黏人没安全感',
    secure: '心态情绪稳定',
    avoidant: '嘴硬喜欢逃避',
    fearful: '又作又怕受伤',
  };
  return labels[style] || '未选择';
}

export function getPhysicalLeverageLabel(leverage: PhysicalLeverage): string {
  const labels: Record<string, string> = {
    none: '没抓手纯聊天',
    pet: '有共同宠物',
    valuables: '有贵重物品在对方家',
    debt: '有借钱账目纠葛',
    lease: '租房退租问题',
    workplace: '工作有业务交集',
  };
  return labels[leverage] || '没抓手纯聊天';
}

export function getSocialBondsLabel(bonds: SocialBonds): string {
  const labels: Record<string, string> = {
    none: '无共同朋友圈',
    parents_good: '双方父母关系好',
    mutual_friend: '有共同朋友能当助攻',
  };
  return labels[bonds] || '无共同朋友圈';
}
