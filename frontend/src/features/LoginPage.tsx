import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { BRAND_LOGO } from '../assets';
import { useAuth } from '../context/authHelpers';
import { Button, Card } from '../components/ui';
import './login.css';

export function LoginPage() {
  const { t } = useTranslation();
  const { logout, failure } = useAuth();
  const [params] = useSearchParams();
  const error = failure ?? (params.get('access') === 'unavailable' ? 'unavailable' : null);
  return (
    <main className="access-page">
      <Card className="access-panel">
        <img src={BRAND_LOGO} width={80} height={80} alt="Opossibim" />
        <span className="access-brand">Opossibim{import.meta.env.MODE === 'staging' && ' · Staging'}</span>
        <h1>{t('auth.accessTitle')}</h1>
        <p>{t('auth.accessHint')}</p>
        {error && <p role="alert">{t(error === 'denied' ? 'auth.denied' : 'auth.unavailable')}</p>}
        {error === 'denied' ? (
          <Button onClick={logout}>{t('auth.switchAccount')}</Button>
        ) : (
          <Button onClick={() => window.location.assign('/api/auth/login')}>
            {t(error ? 'auth.retryBtn' : 'auth.continueEmail')}
          </Button>
        )}
      </Card>
    </main>
  );
}
