export interface User {
  id: string;
  name: string;
  email: string;
}

export function getCurrentUser(): User {
  return { id: '1', name: 'Test', email: 'test@test.com' };
}

export function requireAuth(): User {
  const user = getCurrentUser();
  if (!user) throw new Error('Unauthorized');
  return user;
}
