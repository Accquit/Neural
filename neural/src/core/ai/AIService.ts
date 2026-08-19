import { AIProvider, AIProviderConfig, AIResponse } from './AIProvider';
import { AISettingsManager } from './AISettings';
import { GeminiProvider } from './GeminiProvider';

// We can define dummy providers for the others for now until full APIs are implemented,
// or just implement minimal versions.
const OpenAIProvider: AIProvider = {
  id: 'openai',
  name: 'OpenAI',
  async generateText(prompt: string, config: AIProviderConfig): Promise<AIResponse> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o',
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'OpenAI API Error');
    return { text: data.choices[0].message.content };
  }
};

const ClaudeProvider: AIProvider = {
  id: 'claude',
  name: 'Anthropic Claude',
  async generateText(prompt: string, config: AIProviderConfig): Promise<AIResponse> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey || '',
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: config.model || 'claude-3-5-sonnet-20240620',
        max_tokens: 4096,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Claude API Error');
    return { text: data.content[0].text };
  }
};

const OllamaProvider: AIProvider = {
  id: 'ollama',
  name: 'Ollama (Local)',
  async generateText(prompt: string, config: AIProviderConfig): Promise<AIResponse> {
    const res = await fetch(`${config.endpoint || 'http://localhost:11434'}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        prompt: prompt,
        stream: false
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ollama API Error');
    return { text: data.response };
  }
};

const PROVIDERS: Record<string, AIProvider> = {
  gemini: GeminiProvider,
  openai: OpenAIProvider,
  claude: ClaudeProvider,
  ollama: OllamaProvider
};

export const AIService = {
  async generateText(prompt: string): Promise<AIResponse> {
    const globalSettings = AISettingsManager.getGlobalSettings();
    const providerId = globalSettings.defaultProvider;
    const provider = PROVIDERS[providerId];
    
    if (!provider) {
      throw new Error(`Provider ${providerId} not found.`);
    }

    const config = AISettingsManager.getProviderSettings(providerId);
    
    if (providerId !== 'ollama' && (!config.apiKey || config.apiKey.trim() === '')) {
      throw new Error("AI isn't configured. Open Settings → AI to add a provider.");
    }
    
    return provider.generateText(prompt, {
      apiKey: config.apiKey,
      model: config.defaultModel,
      endpoint: config.endpoint
    });
  }
};
