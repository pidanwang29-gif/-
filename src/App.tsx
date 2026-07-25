import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Phone, GraduationCap, TrendingUp, Cpu, UserRoundSearch } from 'lucide-react';
import { useAppState } from './state';
import { TabId, AppState } from './types';
import PasswordLock, { isUnlocked, lockApp } from './components/PasswordLock';
import Sidebar from './components/Sidebar';
import WeChatTab from './components/WeChatTab';
import PhoneTab from './components/PhoneTab';
import TutorTab from './components/TutorTab';
import UpgradeTab from './components/UpgradeTab';
import CustomerProfileTab from './components/CustomerProfileTab';
import LifecycleProgress from './components/LifecycleProgress';
import CaseActions from './components/CaseActions';
import { loadSettings, ENGINE_LABELS, EngineId } from './ai';
import { generateFullLifecycle, StageStatus } from './generate';

const TAB_META: Record<TabId, { title: string; subtitle: string; icon: React.ReactNode }> = {
  wechat: {
    title: '微信探需工作台',
    subtitle: 'WeChat Inquiry · 初诊诊断与预约钩子',
    icon: <MessageCircle size={18} />,
  },
  profile: {
    title: '用户画像',
    subtitle: 'Customer Intelligence · 统一客户认知视图',
    icon: <UserRoundSearch size={18} />,
  },
  phone: {
    title: '电话攻坚工作台',
    subtitle: 'Phone Sales · 深度痛点拷问与成交锁定',
    icon: <Phone size={18} />,
  },
  tutor: {
    title: '专属套餐交付',
    subtitle: 'Tutor Delivery · 大师级沙盘推演与行动排期',
    icon: <GraduationCap size={18} />,
  },
  upgrade: {
    title: '升级套餐',
    subtitle: 'Upselling · 价值重塑与高价值节点公关',
    icon: <TrendingUp size={18} />,
  },
};

function App() {
  const ctx = useAppState();
  const [unlocked, setUnlocked] = useState(isUnlocked());
  const [activeTab, setActiveTab] = useState<TabId>(ctx.state.caseWorkspace.activeTab || 'wechat');
  const [activeEngine, setActiveEngine] = useState<EngineId>(loadSettings().activeEngine);
  const [lifecycleStages, setLifecycleStages] = useState<StageStatus[]>([]);
  const [lifecycleActive, setLifecycleActive] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    document.title = `LoveEngine · ${TAB_META[activeTab].title}`;
  }, [activeTab]);

  useEffect(() => {
    if (ctx.state.caseWorkspace.activeTab !== activeTab) {
      setActiveTab(ctx.state.caseWorkspace.activeTab);
    }
  }, [activeTab, ctx.state.caseWorkspace.activeTab]);

  useEffect(() => {
    const sync = () => setActiveEngine(loadSettings().activeEngine);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    const interval = setInterval(sync, 1500);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
      clearInterval(interval);
    };
  }, []);

  const handleLock = () => {
    lockApp();
    setUnlocked(false);
  };

  const handleLoadProfile = useCallback(
    (state: AppState, profileId: string) => {
      ctx.loadEntireState({ ...state, activeProfileId: profileId });
      setActiveTab(state.caseWorkspace?.activeTab || 'wechat');
    },
    [ctx]
  );

  const handleProfileSaved = useCallback((profileId: string) => {
    ctx.setActiveProfileId(profileId);
  }, [ctx]);

  const handleProfileDeleted = useCallback((profileId: string) => {
    if (ctx.state.activeProfileId === profileId) ctx.setActiveProfileId(null);
  }, [ctx]);

  const handleTabChange = useCallback((tab: TabId) => {
    setActiveTab(tab);
    ctx.setCaseWorkspace({ activeTab: tab });
  }, [ctx]);

  const handleFullLifecycle = useCallback(async () => {
    if (lifecycleActive) return;
    setLifecycleActive(true);
    abortRef.current = new AbortController();
    try {
      await generateFullLifecycle(ctx, {
        onStageUpdate: setLifecycleStages,
        signal: abortRef.current.signal,
      });
    } catch {
      // handled per-stage
    } finally {
      setLifecycleActive(false);
    }
  }, [ctx, lifecycleActive]);

  const handleDismissLifecycle = useCallback(() => {
    setLifecycleStages([]);
    setLifecycleActive(false);
  }, []);

  if (!unlocked) {
    return <PasswordLock onUnlock={() => setUnlocked(true)} />;
  }

  const meta = TAB_META[activeTab];

  return (
    <div className="h-screen flex flex-col lg:flex-row overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onLock={handleLock}
        currentState={ctx.state}
        onLoadProfile={handleLoadProfile}
        onProfileSaved={handleProfileSaved}
        onProfileDeleted={handleProfileDeleted}
        caseActions={<CaseActions ctx={ctx} />}
      />

      <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Header */}
        <header className="shrink-0 bg-ink-900/70 backdrop-blur-xl border-b border-ink-700/60">
          <div className="px-5 lg:px-8 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-ink-800/80 border border-ink-700/60 flex items-center justify-center text-accent-400 shrink-0">
                {meta.icon}
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink-100 tracking-tight leading-tight truncate">
                  {meta.title}
                </h2>
                <p className="text-xs text-ink-400 leading-tight truncate">{meta.subtitle}</p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2.5 text-xs text-ink-400">
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-ink-800 border border-ink-700">
                <Cpu size={11} className="text-accent-600" />
                <span className="text-ink-200 font-medium">{ENGINE_LABELS[activeEngine]}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-soft" />
                自动持久化
              </span>
            </div>
          </div>
        </header>

        {/* Tab Content */}
        <div className="flex-1 min-h-0 p-4 lg:p-6 overflow-hidden">
          <div key={activeTab} className="animate-fade-in h-full max-w-[1680px] mx-auto">
            {activeTab === 'wechat' && (
              <WeChatTab
                ctx={ctx}
                onFullLifecycle={handleFullLifecycle}
                fullLifecycleRunning={lifecycleActive}
              />
            )}
            {activeTab === 'profile' && (
              <CustomerProfileTab intelligence={ctx.state.customerIntelligence} />
            )}
            {activeTab === 'phone' && (
              <PhoneTab ctx={ctx} fullLifecycleRunning={lifecycleActive} />
            )}
            {activeTab === 'tutor' && (
              <TutorTab ctx={ctx} fullLifecycleRunning={lifecycleActive} />
            )}
            {activeTab === 'upgrade' && (
              <UpgradeTab ctx={ctx} fullLifecycleRunning={lifecycleActive} />
            )}
          </div>
        </div>
      </main>

      {/* Full lifecycle progress overlay */}
      <LifecycleProgress
        stages={lifecycleStages}
        active={lifecycleActive}
        onDismiss={handleDismissLifecycle}
      />
    </div>
  );
}

export default App;
