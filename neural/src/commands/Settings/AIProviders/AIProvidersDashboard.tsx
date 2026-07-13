import { useEffect, useState } from 'react';
import { useNavigation } from '../../../core/NavigationContext';
import { Bot, ChevronRight, Globe, Cpu } from 'lucide-react';
import { ProviderId, AISettingsManager } from '../../../core/ai/AISettings';
import { ProviderConfigView } from './ProviderConfig';
import { motion } from 'framer-motion';

const PROVIDERS = [
  { id: 'gemini' as ProviderId, name: 'Google Gemini', icon: '✨', desc: 'Fast, multimodal reasoning' },
  { id: 'openai' as ProviderId, name: 'OpenAI', icon: '⚡', desc: 'Industry leading intelligence' },
  { id: 'claude' as ProviderId, name: 'Anthropic Claude', icon: '🧠', desc: 'Advanced coding & context' },
  { id: 'ollama' as ProviderId, name: 'Ollama (Local)', icon: '🦙', desc: 'Private, local inference' },
];

export function AIProvidersDashboard() {
  const { push, pop } = useNavigation();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [statuses, setStatuses] = useState<Record<ProviderId, boolean>>({
    gemini: false, openai: false, claude: false, ollama: false
  });
  
  const [globalSettings, setGlobalSettings] = useState(AISettingsManager.getGlobalSettings());

  useEffect(() => {
    // Check statuses
    PROVIDERS.forEach(async (p) => {
      const config = AISettingsManager.getProviderSettings(p.id);
      if (p.id === 'ollama' || (config.apiKey && config.apiKey.length > 5)) {
        const ok = await AISettingsManager.testConnection(p.id, config);
        setStatuses(prev => ({ ...prev, [p.id]: ok }));
      }
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, PROVIDERS.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex < PROVIDERS.length) {
          const p = PROVIDERS[selectedIndex];
          push({
            view: () => <ProviderConfigView providerId={p.id} />,
            title: p.name,
            label: p.name
          });
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        pop();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, push, pop]);

  const toggleGlobal = (key: keyof typeof globalSettings) => {
    const next = { ...globalSettings, [key]: !globalSettings[key] };
    setGlobalSettings(next);
    AISettingsManager.saveGlobalSettings(next);
  };

  return (
    <div className="flex flex-col h-full bg-windowBg">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <Bot className="w-5 h-5 text-accent" />
        <h2 className="text-sm font-semibold tracking-wide text-textMuted uppercase">AI Providers</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col gap-6">
        
        {/* Providers List */}
        <div>
          <h3 className="text-xs font-semibold text-textMuted uppercase tracking-wider mb-3 px-2">Configured Providers</h3>
          <div className="flex flex-col gap-1">
            {PROVIDERS.map((p, i) => {
              const isSelected = i === selectedIndex;
              const isConfigured = statuses[p.id];
              const config = AISettingsManager.getProviderSettings(p.id);

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between p-3 rounded-xl cursor-default transition-all ${
                    isSelected ? 'bg-surfaceHover border border-accent/30' : 'border border-transparent'
                  }`}
                  onClick={() => push({
                    view: () => <ProviderConfigView providerId={p.id} />,
                    title: p.name,
                    label: p.name
                  })}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-surfaceHover flex items-center justify-center text-xl shadow-inner border border-border">
                      {p.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-textMain">{p.name}</h4>
                        {isConfigured ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 font-medium">Connected</span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-surfaceHover text-textMuted font-medium">Not Configured</span>
                        )}
                        {globalSettings.defaultProvider === p.id && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/20 text-accent font-medium">Default</span>
                        )}
                      </div>
                      <p className="text-xs text-textMuted mt-0.5">{p.desc}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 text-textMuted">
                    {config.defaultModel && (
                      <span className="text-xs bg-black/20 px-2 py-1 rounded font-mono">{config.defaultModel}</span>
                    )}
                    <ChevronRight className={`w-4 h-4 ${isSelected ? 'text-accent' : ''}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Settings */}
        <div>
          <h3 className="text-xs font-semibold text-textMuted uppercase tracking-wider mb-3 px-2">Global Settings</h3>
          <div className="flex flex-col gap-1">
            
            <div className={`flex items-center justify-between p-3 rounded-xl cursor-default transition-colors ${selectedIndex === PROVIDERS.length ? 'bg-surfaceHover border border-accent/30' : 'border border-transparent'}`}>
              <div className="flex items-center gap-3">
                <Globe className="w-4 h-4 text-accent" />
                <div>
                  <h4 className="text-sm font-medium text-textMain">Streaming Responses</h4>
                  <p className="text-xs text-textMuted">Stream tokens in real-time</p>
                </div>
              </div>
              <div className={`w-10 h-5 rounded-full p-0.5 transition-colors ${globalSettings.streamingResponses ? 'bg-accent' : 'bg-surfaceHover border border-border'}`} onClick={() => toggleGlobal('streamingResponses')}>
                <motion.div layout className={`w-4 h-4 rounded-full bg-white shadow-sm ${globalSettings.streamingResponses ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </div>

            <div className={`flex items-center justify-between p-3 rounded-xl cursor-default transition-colors ${selectedIndex === PROVIDERS.length + 1 ? 'bg-surfaceHover border border-accent/30' : 'border border-transparent'}`}>
              <div className="flex items-center gap-3">
                <Cpu className="w-4 h-4 text-accent" />
                <div>
                  <h4 className="text-sm font-medium text-textMain">Workspace Memory</h4>
                  <p className="text-xs text-textMuted">Inject context from current project</p>
                </div>
              </div>
              <div className={`w-10 h-5 rounded-full p-0.5 transition-colors ${globalSettings.enableWorkspaceMemory ? 'bg-accent' : 'bg-surfaceHover border border-border'}`} onClick={() => toggleGlobal('enableWorkspaceMemory')}>
                <motion.div layout className={`w-4 h-4 rounded-full bg-white shadow-sm ${globalSettings.enableWorkspaceMemory ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Footer */}
      <div className="px-5 py-2.5 border-t border-border flex items-center justify-between text-xs text-textMuted">
        <span>Use <kbd className="px-1 py-0.5 rounded bg-surfaceHover font-mono">↑↓</kbd> to navigate, <kbd className="px-1 py-0.5 rounded bg-surfaceHover font-mono">Enter</kbd> to edit.</span>
      </div>
    </div>
  );
}
