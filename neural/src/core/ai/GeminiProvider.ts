import { AIProvider, AIProviderConfig, AIResponse } from './AIProvider';

export const GeminiProvider: AIProvider = {
  id: 'gemini',
  name: 'Google Gemini',
  
  async generateText(prompt: string, config: AIProviderConfig): Promise<AIResponse> {
    if (!config.apiKey || config.apiKey === 'mock') {
      await new Promise(r => setTimeout(r, 800));
      return {
        text: JSON.stringify({
          summary: "Added reveal_in_explorer command and separated ProjectDashboard into a reusable component.",
          state: "Workspace and Continue commands are implemented.",
          nextSteps: ["Implement AI Workspace Memory", "Wire up Gemini API call", "Design AI summary widget"],
          blockers: []
        })
      };
    }
    
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${config.model || 'gemini-3.5-flash'}:generateContent?key=${config.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
             responseMimeType: "application/json",
          }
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
