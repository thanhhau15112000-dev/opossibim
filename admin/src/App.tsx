import { useState } from 'react';
import { USER_ROLES } from '@opossibim/shared';
import { AuthProvider } from './context/AuthProvider.tsx';
import { useAuth } from './context/auth-context.ts';
import { AdminLayout, type AdminSection } from './layouts/AdminLayout.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';

function AdminAppContent() {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');

  const effectiveSection: AdminSection =
    user?.role === USER_ROLES.TECHNICIAN ? 'maintenance' : activeSection;

  return (
    <AdminLayout
      activeSection={effectiveSection}
      onSelectSection={setActiveSection}
    >
      {effectiveSection === 'dashboard' ? (
        <DashboardPage />
      ) : (
        <div className="card">
          <div className="card-label">Phân hệ đang phát triển</div>
          <p style={{ margin: 0 }}>
            Module <strong>{effectiveSection}</strong> sẽ được triển khai ở Giai
            đoạn 2 theo kế hoạch <code>docs/MASTER_PLAN.md</code>.
          </p>
        </div>
      )}
    </AdminLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AdminAppContent />
    </AuthProvider>
  );
}
