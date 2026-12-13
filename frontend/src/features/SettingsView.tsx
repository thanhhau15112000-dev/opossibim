import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, Input } from '../components/ui';
import './features.css';

export function SettingsView() {
  const { t } = useTranslation();
  const [firstName, setFirstName] = useState('Minh Quân');
  const [lastName, setLastName] = useState('Nguyễn');
  const [phone, setPhone] = useState('0908 112 233');
  const [email, setEmail] = useState('bql.ktx@opossibim.edu.vn');
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
  };

  return (
    <Card className="settings-card">
      <div className="section-head section-head--flush">
        <h2 className="section-title">{t('settings.sectionTitle')}</h2>
        {saved && <Badge tone="success">{t('common.saved')}</Badge>}
      </div>

      <div className="stack-row" style={{ gap: 16 }}>
        <Avatar name={`${lastName} ${firstName}`} size="lg" />
        <div className="stack-col">
          <button type="button" className="text-link-btn" style={{ textAlign: 'left' }}>
            {t('settings.changeAvatar')}
          </button>
          <span className="cell-sub">{t('settings.avatarHint')}</span>
        </div>
      </div>

      <hr className="settings-divider" />

      <form className="form-grid" onSubmit={handleSave}>
        <div className="settings-grid-2">
          <Input
            id="acc-last"
            label={t('settings.lastName')}
            value={lastName}
            onChange={(e) => {
              setSaved(false);
              setLastName(e.target.value);
            }}
          />
          <Input
            id="acc-first"
            label={t('settings.firstName')}
            value={firstName}
            onChange={(e) => {
              setSaved(false);
              setFirstName(e.target.value);
            }}
          />
        </div>

        <div className="settings-grid-2">
          <Input
            id="acc-phone"
            label={t('settings.phone')}
            value={phone}
            onChange={(e) => {
              setSaved(false);
              setPhone(e.target.value);
            }}
          />
          <Input
            id="acc-email"
            type="email"
            label={t('settings.email')}
            value={email}
            onChange={(e) => {
              setSaved(false);
              setEmail(e.target.value);
            }}
          />
        </div>

        <Input
          id="acc-role"
          label={t('settings.role')}
          value={t('settings.roleValue')}
          disabled
        />

        <hr className="settings-divider" />

        <div className="settings-footer">
          <Button variant="ghost" onClick={() => setSaved(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit">{t('common.saveChanges')}</Button>
        </div>
      </form>
    </Card>
  );
}
