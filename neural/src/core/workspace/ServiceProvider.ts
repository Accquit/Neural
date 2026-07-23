import { ServiceContext } from './types';

export const ServiceProvider = {
  async getActiveServices(_repoPath: string): Promise<ServiceContext[]> {
    // Placeholder implementation for future local dev process management
    // E.g. Vite, Next.js, Docker Compose, etc.
    return [];
  }
};
