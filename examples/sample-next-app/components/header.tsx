import { getCurrentUser } from '../lib/auth';

export function Header() {
  const user = getCurrentUser();
  return (
    <header>
      <span>{user?.name}</span>
    </header>
  );
}
