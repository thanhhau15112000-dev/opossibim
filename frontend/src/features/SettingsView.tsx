import { useRef, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Lock,
  Save,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { USER_ROLES } from '@opossibim/shared';
import { toast } from 'sonner';
import { useAuth } from '../context/authHelpers';
import { Avatar, Badge, Button, Card, Input } from '../components/ui';
import { ELECTRIC_UNIT_PRICE, WATER_UNIT_PRICE } from '../data/mockData';
import './features.css';

export function SettingsView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const nameParts = (user?.fullName ?? 'Nguyễn Minh Quân').trim().split(/\s+/);
  const initialLast = nameParts[0] ?? 'Nguyễn';
  const initialFirst = nameParts.slice(1).join(' ') || 'Minh Quân';

  // Profile state
  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [phone, setPhone] = useState(user?.phone ?? '0908 112 233');
  const [email, setEmail] = useState(user?.email ?? 'bql.ktx@opossibim.edu.vn');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSaved, setProfileSaved] = useState(false);

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  // Operations & Pricing state
  const [electricPrice, setElectricPrice] = useState(String(ELECTRIC_UNIT_PRICE));
  const [waterPrice, setWaterPrice] = useState(String(WATER_UNIT_PRICE));
  const [meterCutoffDay, setMeterCutoffDay] = useState('25');
  const [dueDay, setDueDay] = useState('20');
  const [configSaved, setConfigSaved] = useState(false);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 800 * 1024) {
      toast.error(t('settings.avatarTooLarge'));
      return;
    }
    const url = URL.createObjectURL(file);
    setAvatarPreview(url);
    toast.success(t('settings.toastAvatarUpdated'));
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^(0|\+84)[0-9\s]{8,12}$/.test(phone.trim())) {
      errs.phone = t('residents.errPhoneInvalid');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = t('settings.errEmailInvalid');
    }

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }

    setProfileErrors({});
    setProfileSaved(true);
    toast.success(t('settings.toastProfileSaved'));
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setPwError(t('settings.errCurrentPwRequired'));
      return;
    }
    if (newPassword.length < 6) {
      setPwError(t('settings.errNewPwMin'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(t('settings.errConfirmPwMismatch'));
      return;
    }

    setPwError(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast.success(t('settings.toastPasswordChanged'));
  };

  const handleSaveOperations = (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSaved(true);
    toast.success(t('settings.toastConfigSaved'));
  };

  return (
    <div className="settings-layout">
      {/* Left Column: Account Profile + Security */}
      <div className="settings-col">
        <Card className="settings-card-full">
          <div className="section-head section-head--flush">
            <div className="stack-row" style={{ gap: 8 }}>
              <UserCheck size={18} className="settings-head-icon" />
              <h2 className="section-title">{t('settings.sectionTitle')}</h2>
            </div>
            {profileSaved && <Badge tone="success">{t('common.saved')}</Badge>}
          </div>

          <div className="avatar-upload-row">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt={`${lastName} ${firstName}`}
                className="avatar-upload-preview"
              />
            ) : (
              <Avatar name={`${lastName} ${firstName}`} size="lg" />
            )}
            <div className="stack-col" style={{ gap: 4 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                hidden
                onChange={handleAvatarChange}
              />
              <Button
                variant="outline"
                size="sm"
                icon={<Camera size={14} />}
                onClick={() => fileInputRef.current?.click()}
              >
                {t('settings.changeAvatar')}
              </Button>
              <span className="cell-sub">{t('settings.avatarHint')}</span>
            </div>
          </div>

          <hr className="settings-divider" />

          <form className="form-grid" onSubmit={handleSaveProfile}>
            <div className="settings-grid-2">
              <Input
                id="acc-last"
                label={t('settings.lastName')}
                value={lastName}
                onChange={(e) => {
                  setProfileSaved(false);
                  setLastName(e.target.value);
                }}
              />
              <Input
                id="acc-first"
                label={t('settings.firstName')}
                value={firstName}
                onChange={(e) => {
                  setProfileSaved(false);
                  setFirstName(e.target.value);
                }}
              />
            </div>

            <div className="settings-grid-2">
              <div className="stack-col">
                <Input
                  id="acc-phone"
                  label={t('settings.phone')}
                  value={phone}
                  onChange={(e) => {
                    setProfileSaved(false);
                    setProfileErrors((prev) => ({ ...prev, phone: '' }));
                    setPhone(e.target.value);
                  }}
                />
                {profileErrors.phone && (
                  <span className="field-error">{profileErrors.phone}</span>
                )}
              </div>
              <div className="stack-col">
                <Input
                  id="acc-email"
                  type="email"
                  label={t('settings.email')}
                  value={email}
                  onChange={(e) => {
                    setProfileSaved(false);
                    setProfileErrors((prev) => ({ ...prev, email: '' }));
                    setEmail(e.target.value);
                  }}
                />
                {profileErrors.email && (
                  <span className="field-error">{profileErrors.email}</span>
                )}
              </div>
            </div>

            <Input
              id="acc-role"
              label={t('settings.role')}
              value={
                isAdmin
                  ? t('settings.roleValue')
                  : user?.role === USER_ROLES.TECHNICIAN
                    ? t('auth.roleTech')
                    : t('auth.roleStudent')
              }
              disabled
            />

            <hr className="settings-divider" />

            <div className="settings-footer">
              <Button variant="ghost" onClick={() => setProfileSaved(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" icon={<Save size={14} />}>
                {t('common.saveChanges')}
              </Button>
            </div>
          </form>
        </Card>

        {/* Security / Change Password Card */}
        <Card className="settings-card-full">
          <div className="section-head section-head--flush">
            <div className="stack-row" style={{ gap: 8 }}>
              <Lock size={18} className="settings-head-icon" />
              <h2 className="section-title">{t('settings.securityTitle')}</h2>
            </div>
          </div>

          <form className="form-grid" onSubmit={handleChangePassword}>
            <div className="password-field">
              <Input
                id="pw-current"
                type={showCurrentPw ? 'text' : 'password'}
                label={t('settings.currentPassword')}
                value={currentPassword}
                onChange={(e) => {
                  setPwError(null);
                  setCurrentPassword(e.target.value);
                }}
              />
              <button
                type="button"
                className="password-field__toggle"
                onClick={() => setShowCurrentPw((p) => !p)}
                aria-label="Toggle password visibility"
              >
                {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            <div className="settings-grid-2">
              <div className="password-field">
                <Input
                  id="pw-new"
                  type={showNewPw ? 'text' : 'password'}
                  label={t('settings.newPassword')}
                  value={newPassword}
                  onChange={(e) => {
                    setPwError(null);
                    setNewPassword(e.target.value);
                  }}
                />
                <button
                  type="button"
                  className="password-field__toggle"
                  onClick={() => setShowNewPw((p) => !p)}
                  aria-label="Toggle password visibility"
                >
                  {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              <Input
                id="pw-confirm"
                type={showNewPw ? 'text' : 'password'}
                label={t('settings.confirmPassword')}
                value={confirmPassword}
                onChange={(e) => {
                  setPwError(null);
                  setConfirmPassword(e.target.value);
                }}
              />
            </div>

            {pwError && <span className="field-error">{pwError}</span>}

            <div className="settings-footer">
              <Button type="submit" variant="secondary" icon={<Lock size={14} />}>
                {t('settings.updatePasswordBtn')}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Right Column: Dorm Operations (ADMIN only) */}
      {isAdmin && (
        <div className="settings-col">
          <Card className="settings-card-full">
          <div className="section-head section-head--flush">
            <div className="stack-row" style={{ gap: 8 }}>
              <SlidersHorizontal size={18} className="settings-head-icon" />
              <h2 className="section-title">{t('settings.operationsTitle')}</h2>
            </div>
            {configSaved && <Badge tone="success">{t('common.saved')}</Badge>}
          </div>

          <p className="cell-sub">{t('settings.operationsSubtitle')}</p>

          <hr className="settings-divider" />

          <form className="form-grid" onSubmit={handleSaveOperations}>
            <div className="settings-grid-2">
              <Input
                id="cfg-elec"
                type="number"
                min={0}
                step={100}
                label={t('settings.electricUnitPrice')}
                value={electricPrice}
                onChange={(e) => {
                  setConfigSaved(false);
                  setElectricPrice(e.target.value);
                }}
              />
              <Input
                id="cfg-water"
                type="number"
                min={0}
                step={500}
                label={t('settings.waterUnitPrice')}
                value={waterPrice}
                onChange={(e) => {
                  setConfigSaved(false);
                  setWaterPrice(e.target.value);
                }}
              />
            </div>

            <div className="settings-grid-2">
              <Input
                id="cfg-cutoff"
                type="number"
                min={1}
                max={28}
                label={t('settings.meterCutoffDay')}
                value={meterCutoffDay}
                onChange={(e) => {
                  setConfigSaved(false);
                  setMeterCutoffDay(e.target.value);
                }}
              />
              <Input
                id="cfg-due"
                type="number"
                min={1}
                max={28}
                label={t('settings.paymentDueDay')}
                value={dueDay}
                onChange={(e) => {
                  setConfigSaved(false);
                  setDueDay(e.target.value);
                }}
              />
            </div>

            <div className="drawer-info-card">
              <div className="drawer-info-row">
                <span className="cell-sub">{t('settings.previewElec')}</span>
                <span className="cell-primary tabular-nums">
                  {Number(electricPrice || 0).toLocaleString('vi-VN')}đ / kWh
                </span>
              </div>
              <div className="drawer-info-row">
                <span className="cell-sub">{t('settings.previewWater')}</span>
                <span className="cell-primary tabular-nums">
                  {Number(waterPrice || 0).toLocaleString('vi-VN')}đ / m³
                </span>
              </div>
              <div className="drawer-info-row">
                <span className="cell-sub">{t('settings.previewCycle')}</span>
                <span className="cell-primary tabular-nums">
                  {t('settings.cycleSummary', {
                    cutoff: meterCutoffDay,
                    due: dueDay,
                  })}
                </span>
              </div>
            </div>

            <hr className="settings-divider" />

            <div className="settings-footer">
              <Button type="submit" icon={<Save size={14} />}>
                {t('settings.saveConfigBtn')}
              </Button>
            </div>
          </form>
        </Card>
        </div>
      )}
    </div>
  );
}
