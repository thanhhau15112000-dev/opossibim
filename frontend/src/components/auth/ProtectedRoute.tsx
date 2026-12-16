import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { UserRole } from '@opossibim/shared';
import { getDefaultRouteForRole, useAuth } from '../../context/authHelpers';
import { Button, Card, LoadingSkeleton } from '../ui';

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div style={{ padding: 24, maxWidth: 880, margin: '48px auto' }}>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homeRoute = getDefaultRouteForRole(user.role);
    return (
      <div className="forbidden-page">
        <Card className="forbidden-card">
          <span className="forbidden-card__icon" aria-hidden="true">
            <ShieldAlert size={28} />
          </span>
          <h2 className="forbidden-card__title">{t('auth.forbiddenTitle')}</h2>
          <p className="forbidden-card__desc">
            {t('auth.forbiddenDesc', { role: user.role })}
          </p>
          <Button onClick={() => navigate(homeRoute, { replace: true })}>
            {t('auth.backToHome')}
          </Button>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
