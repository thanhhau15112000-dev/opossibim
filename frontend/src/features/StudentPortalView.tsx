import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge, Button, Card, ConnectionErrorBanner, Input, LoadingSkeleton, Modal, Select, type BadgeTone } from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import type { RegistrationDto, RegistrationOptions, RegistrationState, StayDto, StudentProfile } from '../types/dorm';
import './features.css';

const statusTone: Record<RegistrationState, BadgeTone> = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' };

/** Student home: profile, current place, applications. Registration needs a complete profile. */
export function StudentPortalView() {
  const { t } = useTranslation();
  const profile = useApiData<StudentProfile | null>('/api/students/me');
  const stays = useApiData<StayDto[]>('/api/stays');
  const registrations = useApiData<RegistrationDto[]>('/api/registrations');
  const [editing, setEditing] = useState(false);
  const [applying, setApplying] = useState(false);

  if (profile.loading) return <LoadingSkeleton rows={4} />;
  if (profile.failed) {
    return <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={profile.reload} />;
  }

  const me = profile.data;
  const current = stays.data?.find((s) => s.status === 'ACTIVE');
  const mine = registrations.data ?? [];
  const hasPending = mine.some((r) => r.status === 'PENDING');

  if (!me || editing) {
    return (
      <ProfileForm
        profile={me}
        onCancel={me ? () => setEditing(false) : undefined}
        onSaved={() => { setEditing(false); profile.reload(); }}
      />
    );
  }

  return (
    <>
      <div className="kpi-grid">
        <Card className="section-card">
          <div className="section-head"><h2 className="section-title">{t('dorm.portal.currentPlace')}</h2></div>
          {current ? (
            <div className="stack-col">
              <span className="cell-primary">{t('dorm.buildingLabel', { code: current.buildingCode })} • {current.roomCode} • {current.bedCode}</span>
              <span className="cell-sub">{t('dorm.checkInSince', { date: formatDate(current.checkIn) })} • {formatMoney(current.monthlyPrice)}/{t('rooms.perMonthShort')}</span>
            </div>
          ) : (
            <span className="cell-sub">{t('dorm.portal.noPlace')}</span>
          )}
        </Card>

        <Card className="section-card">
          <div className="section-head">
            <h2 className="section-title">{t('dorm.portal.profile')}</h2>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>{t('dorm.portal.edit')}</Button>
          </div>
          <div className="stack-col">
            <span className="cell-primary">{me.studentCode} • {me.gender ? t(`dorm.gender.${me.gender}`) : '—'} • {me.faculty}</span>
            <span className="cell-sub">{t('dorm.portal.phone')}: {me.phone ?? '—'}</span>
            <span className="cell-sub">{t('dorm.portal.emergency')}: {me.emergencyName ? `${me.emergencyName} • ${me.emergencyPhone}` : '—'}</span>
          </div>
        </Card>
      </div>

      <Card className="section-card">
        <div className="section-head">
          <h2 className="section-title">{t('dorm.portal.applications')}</h2>
          <Button size="sm" variant="primary" disabled={hasPending} onClick={() => setApplying(true)}>
            {current ? t('dorm.portal.renew') : t('dorm.portal.apply')}
          </Button>
        </div>
        {hasPending && <p className="cell-sub">{t('dorm.portal.pendingNote')}</p>}
        {mine.length === 0 ? (
          <span className="cell-sub">{t('dorm.portal.noApplications')}</span>
        ) : (
          <div className="divided-list">
            {mine.map((r) => (
              <div key={r.id} className="divided-list__item">
                <div className="stack-col">
                  <span className="cell-primary">{r.semester} • {t('dorm.buildingLabel', { code: r.buildingCode })} • {t(`dorm.roomType.${r.desiredRoomType}`, { defaultValue: r.desiredRoomType })}</span>
                  <span className="cell-sub">
                    {formatDate(r.submittedAt)}
                    {r.rejectReason && ` • ${r.rejectReason}`}
                    {r.needsBed ? ` • ${t('dorm.portal.waitingBed')}` : ''}
                  </span>
                </div>
                <Badge tone={statusTone[r.status]}>{t(`registrationStatus.${r.status.toLowerCase()}`)}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {applying && <ApplyModal takenSemesters={mine.filter((r) => r.status !== 'REJECTED').map((r) => r.semester)} onClose={() => setApplying(false)} onSubmitted={() => { setApplying(false); registrations.reload(); }} />}
    </>
  );
}

function ProfileForm({ profile, onCancel, onSaved }: { profile: StudentProfile | null; onCancel?: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    studentCode: profile?.studentCode ?? '', gender: profile?.gender ?? 'MALE', faculty: profile?.faculty ?? '',
    phone: profile?.phone ?? '', emergencyName: profile?.emergencyName ?? '', emergencyPhone: profile?.emergencyPhone ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const phoneOk = (v: string) => /^(0|\+84)[0-9 ]{8,12}$/.test(v.trim());
  const valid = /^[A-Za-z0-9-]{4,20}$/.test(form.studentCode.trim()) && form.faculty.trim().length >= 2 &&
    phoneOk(form.phone) && form.emergencyName.trim().length >= 2 && phoneOk(form.emergencyPhone);

  const submit = async () => {
    setBusy(true);
    try {
      await apiClient.put('/api/students/me', form);
      toast.success(t('dorm.portal.toastProfileSaved'));
      onSaved();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="section-card">
      <div className="section-head"><h2 className="section-title">{profile ? t('dorm.portal.profile') : t('dorm.portal.completeProfile')}</h2></div>
      {!profile && <p className="cell-sub">{t('dorm.portal.completeProfileHint')}</p>}
      <div className="form-grid">
        <Input id="p-code" label={t('dorm.portal.studentCode')} value={form.studentCode} disabled={Boolean(profile)} onChange={set('studentCode')} />
        <Select id="p-gender" label={t('dorm.portal.gender')} value={form.gender} disabled={Boolean(profile?.gender)} onChange={set('gender')}
          options={[{ value: 'MALE', label: t('dorm.gender.MALE') }, { value: 'FEMALE', label: t('dorm.gender.FEMALE') }]} />
        <Input id="p-faculty" label={t('dorm.portal.faculty')} value={form.faculty} onChange={set('faculty')} />
        <Input id="p-phone" label={t('dorm.portal.phone')} value={form.phone} onChange={set('phone')} />
        <Input id="p-em-name" label={t('dorm.portal.emergencyName')} value={form.emergencyName} onChange={set('emergencyName')} />
        <Input id="p-em-phone" label={t('dorm.portal.emergencyPhone')} value={form.emergencyPhone} onChange={set('emergencyPhone')} />
      </div>
      {!profile && <p className="cell-sub">{t('dorm.portal.lockedHint')}</p>}
      <div className="table-action-group">
        {onCancel && <Button variant="ghost" onClick={onCancel}>{t('common.cancel')}</Button>}
        <Button variant="primary" disabled={busy || !valid} onClick={() => void submit()}>{t('common.save')}</Button>
      </div>
    </Card>
  );
}

/** A student holds at most one non-rejected application per semester, so semesters already taken are not offered. */
function ApplyModal({ takenSemesters, onClose, onSubmitted }: { takenSemesters: string[]; onClose: () => void; onSubmitted: () => void }) {
  const { t } = useTranslation();
  const { data: options, loading } = useApiData<RegistrationOptions>('/api/registrations/options');
  const [choice, setChoice] = useState({ semester: '', buildingId: '', desiredRoomType: '' });
  const [busy, setBusy] = useState(false);
  const semesters = options?.semesters.filter((s) => !takenSemesters.includes(s)) ?? [];
  const semester = semesters.includes(choice.semester) ? choice.semester : semesters[0] ?? '';
  const building = options?.buildings.find((b) => b.id === choice.buildingId) ?? options?.buildings[0];
  const roomType = building?.roomTypes.includes(choice.desiredRoomType) ? choice.desiredRoomType : building?.roomTypes[0] ?? '';

  const submit = async () => {
    if (!building) return;
    setBusy(true);
    try {
      await apiClient.post('/api/registrations', { semester, buildingId: building.id, desiredRoomType: roomType });
      toast.success(t('dorm.portal.toastSubmitted'));
      onSubmitted();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={t('dorm.portal.applyTitle')} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" disabled={busy || !semester || !building || !roomType} onClick={() => void submit()}>{t('dorm.portal.submit')}</Button></>}>
      {loading || !options ? (
        <LoadingSkeleton rows={2} />
      ) : semesters.length === 0 ? (
        <p className="cell-sub">{t('dorm.portal.noOpenSemester')}</p>
      ) : options.buildings.length === 0 ? (
        <p className="cell-sub">{t('dorm.portal.noBuildings')}</p>
      ) : (
        <div className="form-grid">
          <Select id="a-semester" label={t('dorm.portal.semester')} value={semester} onChange={(e) => setChoice((c) => ({ ...c, semester: e.target.value }))}
            options={semesters.map((s) => ({ value: s, label: s }))} />
          <Select id="a-building" label={t('dorm.portal.building')} value={building?.id ?? ''} onChange={(e) => setChoice((c) => ({ ...c, buildingId: e.target.value }))}
            options={options.buildings.map((b) => ({ value: b.id, label: b.name }))} />
          <Select id="a-type" label={t('dorm.portal.roomType')} value={roomType} onChange={(e) => setChoice((c) => ({ ...c, desiredRoomType: e.target.value }))}
            options={(building?.roomTypes ?? []).map((type) => ({ value: type, label: t(`dorm.roomType.${type}`, { defaultValue: type }) }))} />
        </div>
      )}
    </Modal>
  );
}
