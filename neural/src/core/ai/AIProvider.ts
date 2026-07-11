export interface AIProviderConfig {
  apiKey?: string;
  endpoint?: string;
  model: string;
}

export interface AIResponse {
  text: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  }
}

export interface AIProvider {
  id: string;
  name: string;
  generateText(prompt: string, config: AIProviderConfig): Promise<AIResponse>;
  streamText?(prompt: string, config: AIProviderConfig, onChunk: (text: string) => void): Promise<void>;
}
