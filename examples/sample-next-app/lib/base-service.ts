export abstract class BaseService {
  abstract getName(): string;

  log(message: string): void {
    console.log(`[${this.getName()}] ${message}`);
  }
}

export interface Cacheable {
  getCacheKey(): string;
  invalidateCache(): void;
}
