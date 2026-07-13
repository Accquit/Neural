export type ProviderId = 'gemini' | 'openai' | 'claude' | 'ollama';

export interface ProviderSettings {
  id: ProviderId;
  apiKey?: string;
  defaultModel: string;
  temperature: number;
  maxTokens?: number;
  endpoint?: string;
}

export interface GlobalAISettings {
  defaultProvider: ProviderId;
  streamingResponses: boolean;
  enableWorkspaceMemory: boolean;
  enableAISuggestions: boolean;
  cacheResponses: boolean;
}

const DEFAULT_GLOBAL: GlobalAISettings = {
  defaultProvider: 'gemini',
  streamingResponses: true,
  enableWorkspaceMemory: true,
  enableAISuggestions: true,
  cacheResponses: true,
};

const DEFAULT_PROVIDERS: Record<ProviderId, ProviderSettings> = {
  gemini: { id: 'gemini', defaultModel: 'gemini-2.5-flash', temperature: 0.7 },
  openai: { id: 'openai', defaultModel: 'gpt-4o', temperature: 0.7 },
  claude: { id: 'claude', defaultModel: 'claude-3-5-sonnet-20240620', temperature: 0.7 },
  ollama: { id: 'ollama', defaultModel: '', temperature: 0.7, endpoint: 'http://localhost:11434' },
};

export const AISettingsManager = {
  getGlobalSettings(): GlobalAISettings {
    const saved = localStorage.getItem('neural-ai-global');
    return saved ? { ...DEFAULT_GLOBAL, ...JSON.parse(saved) } : DEFAULT_GLOBAL;
  },
  
  saveGlobalSettings(settings: GlobalAISettings) {
    localStorage.setItem('neural-ai-global', JSON.stringify(settings));
  },

  getProviderSettings(id: ProviderId): ProviderSettings {
    const saved = localStorage.getItem(`neural-ai-provider-${id}`);
    return saved ? { ...DEFAULT_PROVIDERS[id], ...JSON.parse(saved) } : DEFAULT_PROVIDERS[id];
  },

  saveProviderSettings(id: ProviderId, settings: ProviderSettings) {
    localStorage.setItem(`neural-ai-provider-${id}`, JSON.stringify(settings));
  },
  
  async testConnection(id: ProviderId, settings: ProviderSettings): Promise<boolean> {
    try {
      if (id === 'ollama') {
        const res = await fetch(`${settings.endpoint || 'http://localhost:11434'}/api/tags`);
        return res.ok;
      } else if (id === 'gemini') {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${settings.apiKey}`);
        return res.ok;
      } else if (id === 'openai') {
        const res = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${settings.apiKey}` }
        });
        return res.ok;
      } else if (id === 'claude') {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': settings.apiKey || '',
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            model: settings.defaultModel || 'claude-3-5-sonnet-20240620',
            max_tokens: 1,
            messages: [{ role: 'user', content: 'test' }]
          })
        });
        // 400 means connected but invalid input, 401 is unauthorized
        return res.status !== 401 && res.status !== 403;
      }
      return false;
    } catch {
      return false;
    }
  }
};
