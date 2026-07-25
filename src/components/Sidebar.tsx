import { useState, useCallback, useEffect } from 'react';
import {
  Heart,
  Settings,
  ChevronDown,
  ChevronUp,
  Key,
  Eye,
  EyeOff,
  Check,
  MessageCircle,
  Phone,
  GraduationCap,
  TrendingUp,
  Lock,
  Cpu,
  Globe,
  FolderOpen,
  Save,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  UserRoundSearch,
} from 'lucide-react';
import { TabId, AppState } from '../types';
import {
  EngineSettings,
  EngineId,
  ENGINE_MODELS,
  ENGINE_LABELS,
  loadSettings,
  saveSettings,
  testDeepSeekConnection,
} from '../ai';
import { ClientProfile, loadProfiles, saveProfile, deleteProfile } from '../profiles';

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onLock: () => void;
  currentState: AppState;
  onLoadProfile: (state: AppState, profileId: string) => void;
  onProfileSaved: (profileId: string) => void;
  onProfileDeleted: (profileId: string) => void;
  caseActions: React.ReactNode;
}

const TABS: { id: TabId; label: string; icon: React.ReactNode; desc: string }[] = [
  { id: 'wechat', label: '微信探需', icon: <MessageCircle size={18} />, desc: '初诊诊断' },
  { id: 'phone', label: '电话攻坚', icon: <Phone size={18} />, desc: '深度成交' },
  { id: 'tutor', label: '导师交付', icon: <GraduationCap size={18} />, desc: '大师方案' },
  { id: 'upgrade', label: '升级套餐', icon: <TrendingUp size={18} />, desc: '价值重塑' },
  { id: 'profile', label: '用户画像', icon: <UserRoundSearch size={18} />, desc: '客户认知' },
];

const ENGINE_ICONS: Record<EngineId, React.ReactNode> = {
  gemini: <span className="text-base leading-none">✦</span>,
  openai: <span className="text-base leading-none">⬡</span>,
  deepseek: <span className="text-base leading-none">🐋</span>,
};

const SIDEBAR_COLLAPSED_KEY = 'loveengine_sidebar_collapsed_v1';

export default function Sidebar({
  activeTab,
  onTabChange,
  onLock,
  currentState,
  onLoadProfile,
  onProfileSaved,
  onProfileDeleted,
  caseActions,
}: SidebarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [settings, setSettings] = useState<EngineSettings>(loadSettings);
  const [showKeys, setShowKeys] = useState<Record<EngineId, boolean>>({
    gemini: false,
    openai: false,
    deepseek: false,
  });
  const [saved, setSaved] = useState(false);
  const [deepseekTest, setDeepseekTest] = useState<{
    status: 'idle' | 'testing' | 'success' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });
  const [profiles, setProfiles] = useState<ClientProfile[]>([]);
  const [profileName, setProfileName] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setSettings(loadSettings());
    setProfiles(loadProfiles());
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // ignore unavailable storage
    }
  }, [collapsed]);

  const refreshProfiles = useCallback(() => setProfiles(loadProfiles()), []);

  const updateEngine = useCallback(
    (engine: EngineId, patch: Partial<EngineSettings[EngineId]>) => {
      setSettings((s) => {
        const next: EngineSettings = { ...s, [engine]: { ...s[engine], ...patch } };
        saveSettings(next);
        return next;
      });
    },
    []
  );

  const setActiveEngine = useCallback((engine: EngineId) => {
    setSettings((s) => {
      const next: EngineSettings = { ...s, activeEngine: engine };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleSaveKey = useCallback(() => {
    saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }, [settings]);

  const handleTestDeepSeek = useCallback(async () => {
    setDeepseekTest({ status: 'testing', message: '' });
    try {
      const result = await testDeepSeekConnection(settings.deepseek);
      setDeepseekTest({
        status: 'success',
        message: `连接成功 · ${result.model} · thinking ${result.thinking}`,
      });
    } catch (error) {
      setDeepseekTest({
        status: 'error',
        message: error instanceof Error ? error.message : 'DeepSeek 连接测试失败',
      });
    }
  }, [settings.deepseek]);

  const handleSaveProfile = useCallback(() => {
    const name = profileName.trim() || `客户 ${new Date().toLocaleDateString('zh-CN')}`;
    const profile = saveProfile(name, currentState);
    onProfileSaved(profile.id);
    setProfileName('');
    setJustSaved(true);
    refreshProfiles();
    setTimeout(() => setJustSaved(false), 1800);
  }, [profileName, currentState, onProfileSaved, refreshProfiles]);

  const handleDeleteProfile = useCallback(
    (id: string) => {
      deleteProfile(id);
      onProfileDeleted(id);
      refreshProfiles();
    },
    [onProfileDeleted, refreshProfiles]
  );

  const handleLoadProfile = useCallback(
    (p: ClientProfile) => {
      onLoadProfile(p.state, p.id);
    },
    [onLoadProfile]
  );

  const activeCfg = settings[settings.activeEngine];
  const activeKeyOk = activeCfg.apiKey.trim().length > 0;

  return (
    <aside className={`w-full shrink-0 lg:h-screen lg:sticky lg:top-0 flex flex-col bg-ink-900/60 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-ink-700/60 lg:h-[calc(100vh-40px)] lg:overflow-y-auto scrollbar-thin transition-[width] duration-300 ${collapsed ? 'lg:w-[72px]' : 'lg:w-60'}`}>
      {/* Brand */}
      <div className={`p-4 border-b border-ink-700/60 shrink-0 ${collapsed ? 'lg:px-2' : ''}`}>
        <div className={`flex items-center gap-3 ${collapsed ? 'lg:flex-col lg:gap-2' : ''}`}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-500/25 to-gold-500/10 border border-accent-500/30 flex items-center justify-center shadow-glow-accent shrink-0">
            <Heart className="text-accent-400" size={20} fill="currentColor" />
          </div>
          <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <h1 className="text-base font-bold text-ink-100 tracking-tight leading-tight">
              LoveEngine
            </h1>
            <p className="text-[11px] text-ink-400 leading-tight">情感挽回转化工作台</p>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="hidden lg:flex ml-auto h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-400 hover:bg-ink-700/50 hover:text-ink-100 transition-colors"
            aria-label={collapsed ? '展开导航栏' : '折叠导航栏'}
            title={collapsed ? '展开导航栏' : '折叠导航栏'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
      </div>

      {/* Nav */}
      <nav className={`p-3 space-y-1 ${collapsed ? 'lg:px-2' : ''}`}>
        <p className={`text-[10px] font-semibold text-ink-500 uppercase tracking-widest px-3 pt-1 pb-1 ${collapsed ? 'lg:hidden' : ''}`}>
          工作台
        </p>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              title={collapsed ? `${tab.label} · ${tab.desc}` : undefined}
              className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-200 group ${collapsed ? 'lg:justify-center lg:px-2' : ''} ${
                active
                  ? 'bg-gradient-to-r from-accent-500/15 to-transparent text-ink-100 border border-accent-500/30'
                  : 'text-ink-300 hover:text-ink-100 hover:bg-ink-700/40 border border-transparent'
              }`}
            >
              <span
                className={`shrink-0 transition-colors ${
                  active ? 'text-accent-600' : 'text-ink-400 group-hover:text-ink-200'
                }`}
              >
                {tab.icon}
              </span>
              <span className={`flex-1 min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
                <span className="block text-sm font-semibold leading-tight">{tab.label}</span>
                <span className="block text-[11px] text-ink-500 leading-tight mt-0.5">
                  {tab.desc}
                </span>
              </span>
              {active && <span className={`w-1 h-8 rounded-full bg-accent-500 shrink-0 ${collapsed ? 'lg:absolute lg:right-0' : ''}`} />}
            </button>
          );
        })}
      </nav>

      {/* Client Profile Database */}
      <div className={`px-3 pb-2 ${collapsed ? 'lg:px-2' : ''}`}>
        <button
          onClick={() => {
            if (collapsed) setCollapsed(false);
            setProfilesOpen((v) => !v);
          }}
          title={collapsed ? `历史客户档案库${profiles.length ? ` · ${profiles.length}` : ''}` : undefined}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-ink-300 hover:text-ink-100 hover:bg-ink-700/40 transition-all duration-200 ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <FolderOpen size={16} />
            <span className={collapsed ? 'lg:hidden' : ''}>📁 历史客户档案库</span>
            {profiles.length > 0 && (
              <span className={`text-xs font-normal text-ink-400 ${collapsed ? 'lg:hidden' : ''}`}>{profiles.length}</span>
            )}
          </span>
          <span className={collapsed ? 'lg:hidden' : ''}>{profilesOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</span>
        </button>

        <div
          className={`grid transition-all duration-300 ease-out ${
            profilesOpen && !collapsed ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="glass-card p-3 space-y-3">
              {caseActions}
              <div className="h-px bg-ink-700/60" />
              {/* Save current */}
              <div>
                <label className="premium-label text-[10px] flex items-center gap-1">
                  <Save size={10} className="text-gold-600" />
                  保存当前客户档案
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="为客户命名（如：小美28岁异地）"
                    className="premium-input text-xs flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveProfile();
                    }}
                  />
                  <button
                    onClick={handleSaveProfile}
                    className="btn-gold text-xs px-3 shrink-0"
                    title="保存"
                  >
                    {justSaved ? (
                      <Check size={14} className="text-emerald-600" />
                    ) : (
                      <Save size={14} />
                    )}
                  </button>
                </div>
              </div>

              {/* Saved list */}
              {profiles.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto scrollbar-thin pr-1">
                  {profiles.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 bg-ink-900/60 border border-ink-700/50 rounded-lg p-2 group hover:border-accent-500/30 transition-colors"
                    >
                      <button
                        onClick={() => handleLoadProfile(p)}
                        className="flex-1 min-w-0 text-left"
                        title="加载此档案"
                      >
                        <p className="text-xs font-semibold text-ink-100 truncate">{p.name}</p>
                        <p className="text-[10px] text-ink-500">
                          {new Date(p.savedAt).toLocaleString('zh-CN', {
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </button>
                      <button
                        onClick={() => handleDeleteProfile(p.id)}
                        className="text-ink-400 hover:text-red-500 transition-colors shrink-0 p-1"
                        title="删除"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-ink-500 text-center py-2">
                  暂无已保存档案
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Settings */}
      <div className={`px-3 pb-3 mt-auto ${collapsed ? 'lg:px-2' : ''}`}>
        <button
          data-api-settings="true"
          aria-expanded={settingsOpen && !collapsed}
          onClick={() => {
            if (collapsed) setCollapsed(false);
            setSettingsOpen((v) => !v);
          }}
          title={collapsed ? 'API 设置' : undefined}
          className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-ink-300 hover:text-ink-100 hover:bg-ink-700/40 transition-all duration-200 ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <Settings size={16} />
            <span className={collapsed ? 'lg:hidden' : ''}>API 设置</span>
          </span>
          <span className={`flex items-center gap-2 ${collapsed ? 'lg:absolute lg:right-1 lg:top-1' : ''}`}>
            <span
              className={`w-2 h-2 rounded-full ${
                activeKeyOk ? 'bg-emerald-500' : 'bg-red-500'
              }`}
              title={activeKeyOk ? '当前引擎已配置' : '当前引擎未配置'}
            />
            <span className={collapsed ? 'lg:hidden' : ''}>{settingsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</span>
          </span>
        </button>

        <div
          className={`grid transition-all duration-300 ease-out ${
            settingsOpen && !collapsed ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="glass-card p-3.5 space-y-3.5">
              {/* Active engine selector */}
              <div>
                <label className="premium-label flex items-center gap-1.5 text-[10px]">
                  <Cpu size={11} className="text-accent-400" />
                  当前使用 AI 引擎
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(ENGINE_LABELS) as EngineId[]).map((eid) => {
                    const active = settings.activeEngine === eid;
                    return (
                      <button
                        key={eid}
                        onClick={() => setActiveEngine(eid)}
                        className={`flex flex-col items-center gap-1 px-2 py-2.5 rounded-lg border text-xs font-semibold transition-all duration-200 ${
                          active
                            ? 'bg-accent-50 border-accent-300 text-accent-700 shadow-glow-accent'
                            : 'bg-ink-750 border-ink-700 text-ink-300 hover:text-ink-100 hover:border-ink-600'
                        }`}
                      >
                        <span className="text-lg">{ENGINE_ICONS[eid]}</span>
                        {ENGINE_LABELS[eid].split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-ink-500 mt-1.5 leading-relaxed">
                  所有生成请求将使用此引擎，并注入"Gemini情感灵魂"系统提示。
                </p>
              </div>

              <div className="h-px bg-ink-700/60" />

              <EngineSection
                engine="gemini"
                settings={settings}
                showKey={showKeys.gemini}
                onToggleKey={() => setShowKeys((s) => ({ ...s, gemini: !s.gemini }))}
                onChange={updateEngine}
              />

              <div className="h-px bg-ink-700/60" />

              <EngineSection
                engine="openai"
                settings={settings}
                showKey={showKeys.openai}
                onToggleKey={() => setShowKeys((s) => ({ ...s, openai: !s.openai }))}
                onChange={updateEngine}
                showBaseUrl
              />

              <div className="h-px bg-ink-700/60" />

              <EngineSection
                engine="deepseek"
                settings={settings}
                showKey={showKeys.deepseek}
                onToggleKey={() => setShowKeys((s) => ({ ...s, deepseek: !s.deepseek }))}
                onChange={updateEngine}
                showBaseUrl
                onTestConnection={handleTestDeepSeek}
                connectionTest={deepseekTest}
              />

              <button onClick={handleSaveKey} className="btn-ghost w-full text-xs">
                {saved ? (
                  <>
                    <Check size={14} className="text-emerald-600" />
                    <span className="text-emerald-600">全部已保存</span>
                  </>
                ) : (
                  '保存全部配置'
                )}
              </button>
              <p className="text-[11px] text-ink-500 leading-relaxed">
                所有 Key 与 Base URL 仅存储于浏览器 localStorage，不会上传到任何服务器。
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={onLock}
          title={collapsed ? '锁定工作台' : undefined}
          className={`w-full flex items-center gap-2 px-3 py-2.5 mt-2 rounded-lg text-ink-400 hover:text-ink-100 hover:bg-ink-700/40 transition-all duration-200 text-sm ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
        >
          <Lock size={15} />
          <span className={collapsed ? 'lg:hidden' : ''}>锁定工作台</span>
        </button>
      </div>
    </aside>
  );
}

function EngineSection({
  engine,
  settings,
  showKey,
  onToggleKey,
  onChange,
  showBaseUrl = false,
  onTestConnection,
  connectionTest,
}: {
  engine: EngineId;
  settings: EngineSettings;
  showKey: boolean;
  onToggleKey: () => void;
  onChange: (engine: EngineId, patch: Partial<EngineSettings[EngineId]>) => void;
  showBaseUrl?: boolean;
  onTestConnection?: () => void;
  connectionTest?: {
    status: 'idle' | 'testing' | 'success' | 'error';
    message: string;
  };
}) {
  const cfg = settings[engine];
  const isActive = settings.activeEngine === engine;

  return (
    <div
      className={`space-y-2.5 rounded-lg p-3 border transition-colors ${
        isActive ? 'border-accent-300 bg-accent-50' : 'border-ink-700 bg-ink-750'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold text-ink-100">
          <span className="text-sm">{ENGINE_ICONS[engine]}</span>
          {ENGINE_LABELS[engine]}
          {isActive && (
            <span className="text-[9px] uppercase tracking-wider text-accent-600 font-bold ml-1">
              ● 使用中
            </span>
          )}
        </span>
      </div>

      <div>
        <label className="premium-label flex items-center gap-1 text-[10px]">
          <Key size={10} className="text-gold-600" />
          API Key
        </label>
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            value={cfg.apiKey}
            onChange={(e) => onChange(engine, { apiKey: e.target.value })}
            placeholder={`${ENGINE_LABELS[engine]} API Key`}
            className="premium-input pr-9 text-xs font-mono"
          />
          <button
            type="button"
            onClick={onToggleKey}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-200 transition-colors"
          >
            {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
      </div>

      {showBaseUrl && (
        <div>
          <label className="premium-label flex items-center gap-1 text-[10px]">
            <Globe size={10} className="text-sky-600" />
            Base URL
          </label>
          <input
            type="text"
            value={cfg.baseUrl || ''}
            onChange={(e) => onChange(engine, { baseUrl: e.target.value })}
            placeholder={
              engine === 'openai' ? 'https://api.openai.com/v1' : 'https://api.deepseek.com'
            }
            className="premium-input text-xs font-mono"
          />
        </div>
      )}

      <div>
        <label className="premium-label text-[10px]">模型</label>
        <select
          value={cfg.model}
          onChange={(e) => onChange(engine, { model: e.target.value })}
          className="premium-input cursor-pointer text-xs"
        >
          {!ENGINE_MODELS[engine].includes(cfg.model) && (
            <option value={cfg.model}>{cfg.model}</option>
          )}
          {ENGINE_MODELS[engine].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {engine === 'deepseek' && onTestConnection && connectionTest && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onTestConnection}
            disabled={connectionTest.status === 'testing'}
            className="btn-ghost w-full text-xs disabled:cursor-not-allowed disabled:opacity-60"
          >
            {connectionTest.status === 'testing' ? '正在测试连接…' : '测试 DeepSeek 连接'}
          </button>
          {connectionTest.message && (
            <p
              className={`text-[10px] leading-relaxed ${
                connectionTest.status === 'success' ? 'text-emerald-600' : 'text-red-500'
              }`}
            >
              {connectionTest.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
