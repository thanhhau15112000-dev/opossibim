import { useState } from 'react';
import { Eye, EyeOff, LogIn, ShieldCheck, UserPlus, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { USER_ROLES, type UserRole } from '@opossibim/shared';
import { toast } from 'sonner';
import { BRAND_LOGO } from '../assets';
import {
  DEMO_USERS,
  getDefaultRouteForRole,
  useAuth,
} from '../context/authHelpers';
import { ApiError } from '../lib/api';
import { Badge, Button, Card, Input, SegmentedTabs } from '../components/ui';
import './features.css';

type AuthMode = 'login' | 'register';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { login, register, loginAsDemoRole } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState(DEMO_USERS.ADMIN.email);
  const [password, setPassword] = useState('Opossibim@123');
  const [fullName, setFullName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [serverOffline, setServerOffline] = useState(false);

  const handleQuickFill = (role: UserRole) => {
    setMode('login');
    setEmail(DEMO_USERS[role].email);
    setPassword('Opossibim@123');
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setServerOffline(false);
    setSubmitting(true);

    try {
      const authedUser =
        mode === 'login'
          ? await login({ email: email.trim(), password })
          : await register({
              email: email.trim(),
              password,
              fullName: fullName.trim(),
              studentCode: studentCode.trim(),
              phone: phone.trim() || undefined,
            });

      toast.success(
        t('auth.welcomeToast', { name: authedUser.fullName }),
      );
      navigate(getDefaultRouteForRole(authedUser.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        const detailMessages = err.errors
          ? Object.values(err.errors).flat().filter(Boolean)
          : [];
        setFieldErrors(err.errors ?? {});
        setErrorMessage(
          detailMessages.length > 0 ? detailMessages.join(' • ') : err.message,
        );
        if (err.status >= 500) {
          setServerOffline(true);
        }
      } else {
        setServerOffline(true);
        setErrorMessage(t('auth.serverUnavailable'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfflineDemo = (role: UserRole) => {
    const demoUser = loginAsDemoRole(role);
    toast.info(
      t('auth.offlineDemoToast', { name: demoUser.fullName, role: demoUser.role }),
    );
    navigate(getDefaultRouteForRole(demoUser.role), { replace: true });
  };

  return (
    <div className="auth-page">
      <Card className="auth-card">
        <div className="auth-card__brand">
          <img
            src={BRAND_LOGO}
            alt={t('common.brand')}
            className="auth-card__logo"
          />
          <h1 className="auth-card__title">{t('common.brand')}</h1>
          <p className="auth-card__subtitle">{t('auth.subtitle')}</p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <SegmentedTabs
            value={mode}
            onChange={(next) => {
              setMode(next);
              setErrorMessage(null);
            }}
            options={[
              { value: 'login', label: t('auth.tabLogin') },
              { value: 'register', label: t('auth.tabRegister') },
            ]}
          />
        </div>

        {errorMessage && (
          <div className="auth-error-box" role="alert">
            <span>{errorMessage}</span>
          </div>
        )}

        <form className="form-grid" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <Input
                id="auth-fullname"
                label={t('residents.fieldName')}
                placeholder={t('residents.fieldNamePlaceholder')}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <div className="settings-grid-2">
                <div className="stack-col">
                  <Input
                    id="auth-stucode"
                    label={t('residents.fieldCode')}
                    placeholder="SV2026099"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    required
                  />
                  {fieldErrors.studentCode?.[0] && (
                    <span className="field-error">{fieldErrors.studentCode[0]}</span>
                  )}
                </div>
                <div className="stack-col">
                  <Input
                    id="auth-phone"
                    label={t('residents.fieldPhone')}
                    placeholder="0912345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  {fieldErrors.phone?.[0] && (
                    <span className="field-error">{fieldErrors.phone[0]}</span>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="stack-col">
            <Input
              id="auth-email"
              type="email"
              label={t('settings.email')}
              placeholder="admin@ktx.opossibim.edu.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {fieldErrors.email?.[0] && (
              <span className="field-error">{fieldErrors.email[0]}</span>
            )}
          </div>

          <div className="password-field">
            <Input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              label={t('auth.passwordLabel')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="password-field__toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <Button
            type="submit"
            fullWidth
            disabled={submitting}
            icon={mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
          >
            {submitting
              ? t('auth.submitting')
              : mode === 'login'
                ? t('auth.loginBtn')
                : t('auth.registerBtn')}
          </Button>
        </form>

        <hr className="settings-divider" />

        <div className="auth-demo-section">
          <div className="auth-demo-section__head">
            <span className="cell-sub">{t('auth.demoAccountsTitle')}</span>
            <Badge tone="neutral" variant="chip">
              Opossibim@123
            </Badge>
          </div>

          <div className="auth-demo-grid">
            <Button
              size="sm"
              variant="outline"
              icon={<ShieldCheck size={14} />}
              onClick={() => handleQuickFill(USER_ROLES.ADMIN)}
            >
              Admin
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Wrench size={14} />}
              onClick={() => handleQuickFill(USER_ROLES.TECHNICIAN)}
            >
              {t('auth.roleTech')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleQuickFill(USER_ROLES.STUDENT)}
            >
              {t('auth.roleStudent')}
            </Button>
          </div>

          {serverOffline && (
            <div className="auth-offline-fallback">
              <span className="cell-sub">{t('auth.offlineDemoHint')}</span>
              <div className="auth-demo-grid">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleOfflineDemo(USER_ROLES.ADMIN)}
                >
                  Demo Admin
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleOfflineDemo(USER_ROLES.TECHNICIAN)}
                >
                  Demo KTV
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleOfflineDemo(USER_ROLES.STUDENT)}
                >
                  Demo SV
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
