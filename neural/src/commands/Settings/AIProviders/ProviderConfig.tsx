import { useEffect, useState } from 'react';
import { useNavigation } from '../../../core/NavigationContext';
import { AISettingsManager, ProviderId, ProviderSettings } from '../../../core/ai/AISettings';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Save, XCircle } from 'lucide-react';

interface ProviderConfigProps {
  providerId: ProviderId;
}

export function ProviderConfigView({ providerId }: ProviderConfigProps) {
  const { pop } = useNavigation();
  const [config, setConfig] = useState<ProviderSettings>(() => AISettingsManager.getProviderSettings(providerId));
  const [globalSettings, setGlobalSettings] = useState(() => AISettingsManager.getGlobalSettings());
  
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  
  const isLocal = providerId === 'ollama';

  const titleMap = {
    gemini: 'Google Gemini',
    openai: 'OpenAI',
    claude: 'Anthropic Claude',
    ollama: 'Ollama (Local)'
  };

  useEffect(() => {
    if (isLocal) {
      testConnection();
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        pop();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pop]);

  const testConnection = async () => {
    setStatus('testing');
    const ok = await AISettingsManager.testConnection(providerId, config);
    setStatus(ok ? 'success' : 'error');
    
    if (ok && isLocal) {
      try {
        const res = await fetch(`${config.endpoint || 'http://localhost:11434'}/api/tags`);
        const data = await res.json();
        setOllamaModels(data.models.map((m: any) => m.name));
      } catch (e) {}
    }
  };

  const handleSave = () => {
    AISettingsManager.saveProviderSettings(providerId, config);
    pop();
  };

  const setAsDefault = () => {
    const next = { ...globalSettings, defaultProvider: providerId };
    setGlobalSettings(next);
    AISettingsManager.saveGlobalSettings(next);
  };

  return (
    <div className="flex flex-col h-full bg-windowBg">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <div className="p-1 rounded-md hover:bg-surfaceHover cursor-pointer" onClick={pop}>
          <ArrowLeft className="w-4 h-4 text-textMuted" />
        </div>
        <h2 className="text-sm font-semibold tracking-wide text-textMain">{titleMap[providerId]} Configuration</h2>
        
        {status === 'success' && <div className="ml-auto flex items-center gap-1.5 px-2 py-0.5 rounded bg-green-500/10 text-green-400 text-xs font-medium"><CheckCircle2 className="w-3.5 h-3.5"/> Connected</div>}
        {status === 'error' && <div className="ml-auto flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-500/10 text-red-400 text-xs font-medium"><XCircle className="w-3.5 h-3.5"/> Failed</div>}
        {status === 'testing' && <div className="ml-auto flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-xs font-medium"><Loader2 className="w-3.5 h-3.5 animate-spin"/> Testing</div>}
      </div>

      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar flex flex-col gap-6">
        
        {!isLocal && (
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-textMuted uppercase tracking-wide">API Key</label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                className="w-full bg-surfaceHover border border-border rounded-lg px-3 py-2 text-sm text-textMain focus:outline-none focus:border-accent"
                placeholder="sk-..."
                value={config.apiKey || ''}
                onChange={e => setConfig({ ...config, apiKey: e.target.value })}
              />
              <button 
                className="absolute right-3 top-2.5 text-textMuted hover:text-textMain"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {isLocal && (
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-textMuted uppercase tracking-wide">Endpoint URL</label>
            <input
              type="text"
              className="w-full bg-surfaceHover border border-border rounded-lg px-3 py-2 text-sm text-textMain focus:outline-none focus:border-accent font-mono"
              placeholder="http://localhost:11434"
              value={config.endpoint || ''}
              onChange={e => setConfig({ ...config, endpoint: e.target.value })}
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-textMuted uppercase tracking-wide">Default Model</label>
            {isLocal && (
              <button className="text-xs text-accent hover:underline" onClick={testConnection}>Refresh Models</button>
            )}
          </div>
          
          {isLocal && ollamaModels.length > 0 ? (
            <select
              className="w-full bg-surfaceHover border border-border rounded-lg px-3 py-2 text-sm text-textMain focus:outline-none focus:border-accent appearance-none font-mono"
              value={config.defaultModel}
              onChange={e => setConfig({ ...config, defaultModel: e.target.value })}
            >
              <option value="">Select a model...</option>
              {ollamaModels.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          ) : (
            <input
              type="text"
              className="w-full bg-surfaceHover border border-border rounded-lg px-3 py-2 text-sm text-textMain focus:outline-none focus:border-accent font-mono"
              placeholder={providerId === 'gemini' ? 'gemini-2.5-flash' : providerId === 'openai' ? 'gpt-4o' : 'claude-3-5-sonnet-20240620'}
              value={config.defaultModel || ''}
              onChange={e => setConfig({ ...config, defaultModel: e.target.value })}
            />
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-textMuted uppercase tracking-wide">Temperature</label>
            <span className="text-xs font-mono text-textMuted">{config.temperature.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            className="w-full accent-accent"
            value={config.temperature}
            onChange={e => setConfig({ ...config, temperature: parseFloat(e.target.value) })}
          />
          <div className="flex items-center justify-between text-[10px] text-textMuted px-1">
            <span>Precise</span>
            <span>Creative</span>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex flex-col gap-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input 
              type="checkbox" 
              checked={globalSettings.defaultProvider === providerId}
              onChange={setAsDefault}
              className="accent-accent w-4 h-4 rounded border-border"
            />
            <span className="text-sm text-textMain">Set as default AI provider</span>
          </label>
        </div>
      </div>

      <div className="px-5 py-4 border-t border-border flex items-center justify-end gap-3 bg-surfaceHover/30">
        <button 
          onClick={testConnection}
          className="px-4 py-2 text-sm font-medium text-textMain bg-surfaceHover hover:bg-white/10 border border-border rounded-lg transition-colors"
        >
          Test Connection
        </button>
        <button 
          onClick={handleSave}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-windowBg bg-accent hover:brightness-110 rounded-lg transition-all shadow-lg shadow-accent/20"
        >
          <Save className="w-4 h-4" /> Save
        </button>
      </div>
    </div>
  );
}
