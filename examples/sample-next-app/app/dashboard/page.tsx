import { getCurrentUser } from '../../lib/auth';
import { Header } from '../../components/header';

export default function DashboardPage() {
  const user = getCurrentUser();
  return (
    <div>
      <Header />
      <h1>Dashboard</h1>
    </div>
  );
}
