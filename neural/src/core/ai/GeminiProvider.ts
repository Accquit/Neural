import { AIProvider, AIProviderConfig, AIResponse } from './AIProvider';

export const GeminiProvider: AIProvider = {
  id: 'gemini',
  name: 'Google Gemini',
  
  async generateText(prompt: string, config: AIProviderConfig): Promise<AIResponse> {
    if (!config.apiKey || config.apiKey === 'mock') {
      throw new Error("API key is not configured. Please set your Gemini API key in Settings -> AI Providers.");
    }
    
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${config.model || 'gemini-3.5-flash'}:generateContent?key=${config.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'API request failed');
      
      return {
        text: data.candidates[0].content.parts[0].text
      };
    } catch (e: any) {
      console.error(e);
      return { text: JSON.stringify({ summary: "Failed to connect to AI.", state: "Error", nextSteps: [], blockers: [e.message] }) };
    }
  }
};
