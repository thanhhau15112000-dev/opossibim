import { useTranslation } from 'react-i18next';
import { BRAND_LOGO } from '../assets';
import { useAuth } from '../context/authHelpers';
import { Button, Card } from '../components/ui';

import { DashboardView } from './DashboardView';
import { initialRooms, initialInvoices, initialMaintenance, initialRegistrations } from '../data/mockData';

export function LoginPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  if (import.meta.env.MODE === 'staging') {
    return <main style={{ maxWidth: 1180, margin: 'auto', padding: '2rem' }}>
      <h1>Opossibim · Staging</h1>
      <p role="status" style={{ margin: '1rem 0' }}>{t('auth.sampleOnly')}</p>
      <DashboardView rooms={initialRooms} registrations={initialRegistrations}
        invoices={initialInvoices} tickets={initialMaintenance} />
      <Button onClick={() => window.location.reload()}>{t('auth.retryBtn')}</Button>
    </main>;
  }
  return <main className="forbidden-page">
    <Card className="forbidden-card">
      <img src={BRAND_LOGO} width={72} height={72} alt="Opossibim" />
      <h1>{t('auth.accessTitle')}</h1>
      <p>{t('auth.accessHint')}</p>
      <Button onClick={() => window.location.reload()}>{t('auth.retryBtn')}</Button>
      <Button variant="outline" onClick={logout}>{t('auth.switchAccount')}</Button>
    </Card>
  </main>;
}
