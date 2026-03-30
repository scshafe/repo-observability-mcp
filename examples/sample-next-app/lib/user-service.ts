import { BaseService, type Cacheable } from './base-service';
import type { User } from './auth';

export class UserService extends BaseService implements Cacheable {
  getName(): string {
    return 'UserService';
  }

  getCacheKey(): string {
    return 'users';
  }

  invalidateCache(): void {
    // noop
  }

  async getUser(id: string): Promise<User> {
    return { id, name: 'Test', email: 'test@test.com' };
  }
}
