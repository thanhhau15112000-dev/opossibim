import { useTranslation } from 'react-i18next';
import { BRAND_LOGO } from '../assets';
import { useAuth } from '../context/authHelpers';
import { Button, Card } from '../components/ui';

export function LoginPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();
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
