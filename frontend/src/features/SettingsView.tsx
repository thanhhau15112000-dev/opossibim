import { useRef, useState } from 'react';
import {
  Camera,
  Save,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { USER_ROLES } from '@opossibim/shared';
import { toast } from 'sonner';
import { useAuth } from '../context/authHelpers';
import { Avatar, Badge, Button, Card, Input, Select } from '../components/ui';
import { ELECTRIC_UNIT_PRICE, WATER_UNIT_PRICE } from '../data/mockData';
import './features.css';

const DUE_DAYS = [5, 10, 15, 20];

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
  const email = user?.email ?? '';
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSaved, setProfileSaved] = useState(false);

  // Operations & Pricing state
  const [electricPrice, setElectricPrice] = useState(String(ELECTRIC_UNIT_PRICE));
  const [waterPrice, setWaterPrice] = useState(String(WATER_UNIT_PRICE));
  // Readings close at month end and invoices go out on the 1st, so only the due day is a choice.
  const [dueDay, setDueDay] = useState('15');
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
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }

    setProfileErrors({});
    setProfileSaved(true);
    toast.success(t('settings.toastProfileSaved'));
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
            <div>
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
              <Input
                id="acc-email"
                type="email"
                label={t('settings.email')}
                value={email}
                readOnly
              />
            </div>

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

            <Select
              id="cfg-due"
              label={t('settings.paymentDueDay')}
              value={dueDay}
              onChange={(e) => {
                setConfigSaved(false);
                setDueDay(e.target.value);
              }}
              options={DUE_DAYS.map((day) => ({
                value: String(day),
                label: t('settings.dueDayValue', { day }),
              }))}
            />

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
