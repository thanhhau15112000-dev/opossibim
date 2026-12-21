import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge, Button, Card, ConnectionErrorBanner, Input, LoadingSkeleton, Select, type BadgeTone } from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import { priorityGroups, type MyRoomDto, type PriorityGroup, type RegistrationDto, type RegistrationOptions, type RegistrationState, type StayDto, type StudentProfile } from '../types/dorm';
import { BedGrid } from './BedGrid';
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

  if (me && applying && !editing) {
    return (
      <ApplyForm
        profile={me}
        takenSemesters={mine.filter((r) => r.status !== 'REJECTED').map((r) => r.semester)}
        onCancel={() => setApplying(false)}
        onEditProfile={() => setEditing(true)}
        onSubmitted={() => { setApplying(false); registrations.reload(); }}
      />
    );
  }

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

      {current && <MyRoomCard />}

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
                  {r.reviewNote && <span className="notice-note">{t('dorm.notices.note', { note: r.reviewNote })}</span>}
                </div>
                <Badge tone={statusTone[r.status]}>{t(`registrationStatus.${r.status.toLowerCase()}`)}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

    </>
  );
}

/** The student's own room: who sleeps where, with roommates shown by name and faculty only. */
function MyRoomCard() {
  const { t } = useTranslation();
  const { data: room, loading, failed, reload } = useApiData<MyRoomDto | null>('/api/stays/my-room');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = room?.beds.find((b) => b.id === selectedId) ?? null;

  return (
    <Card className="section-card">
      <div className="section-head">
        <h2 className="section-title">{t('dorm.portal.myRoom')}</h2>
        {room && <span className="cell-sub">{t('dorm.buildingLabel', { code: room.buildingCode })} • {room.roomCode} • {t('dorm.rooms.floor', { floor: room.floor })}</span>}
      </div>
      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : failed ? (
        <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />
      ) : !room ? (
        <span className="cell-sub">{t('dorm.portal.noPlace')}</span>
      ) : (
        <>
          <BedGrid beds={room.beds} selectedId={selectedId} onSelect={setSelectedId} />
          <div className="bed-detail">
            {!selected ? (
              <span className="cell-sub">{t('dorm.rooms.pickBed')}</span>
            ) : selected.mine ? (
              <span className="cell-primary">{selected.bedCode} • {t('dorm.portal.myBed')}</span>
            ) : selected.studentName ? (
              <dl className="detail-list">
                <dt>{t('dorm.rooms.bed')}</dt><dd className="tabular-nums">{selected.bedCode}</dd>
                <dt>{t('dorm.rooms.resident')}</dt><dd>{selected.studentName}</dd>
                <dt>{t('dorm.portal.faculty')}</dt><dd>{selected.faculty ?? '—'}</dd>
              </dl>
            ) : (
              <span className="cell-primary">{selected.bedCode} • {selected.maintenance ? t('dorm.rooms.bedMaintenance') : t('dorm.rooms.bedEmpty')}</span>
            )}
          </div>
        </>
      )}
    </Card>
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

const range = (from: number, to: number, fmt: (n: number) => string) => (from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`);

/**
 * Application form, laid out like a paper dorm form: who applies (read from the profile), what they ask for,
 * priority group, then acceptance of the rules. Choices are preset; the note is the only free text.
 * A student holds at most one non-rejected application per semester, so semesters already taken are not offered.
 */
function ApplyForm({ profile, takenSemesters, onCancel, onEditProfile, onSubmitted }: {
  profile: StudentProfile; takenSemesters: string[]; onCancel: () => void; onEditProfile: () => void; onSubmitted: () => void;
}) {
  const { t } = useTranslation();
  const { data: options, loading, failed, reload } = useApiData<RegistrationOptions>('/api/registrations/options');
  const [choice, setChoice] = useState({ semester: '', buildingId: '', roomType: '', priorityGroup: 'NONE' as PriorityGroup, note: '' });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const pick = (patch: Partial<typeof choice>) => setChoice((c) => ({ ...c, ...patch }));

  const semesters = options?.semesters.filter((s) => !takenSemesters.includes(s.code)) ?? [];
  const semester = semesters.find((s) => s.code === choice.semester) ?? semesters[0];
  const building = options?.buildings.find((b) => b.id === choice.buildingId) ?? options?.buildings[0];
  const roomType = building?.roomTypes.find((r) => r.type === choice.roomType) ?? building?.roomTypes[0];
  const canSubmit = Boolean(semester && building && roomType && agreed) && !busy;

  const submit = async () => {
    if (!semester || !building || !roomType) return;
    setBusy(true);
    try {
      await apiClient.post('/api/registrations', {
        semester: semester.code, buildingId: building.id, desiredRoomType: roomType.type,
        priorityGroup: choice.priorityGroup, note: choice.note.trim() || undefined, agreeRules: true,
      });
      toast.success(t('dorm.portal.toastSubmitted'));
      onSubmitted();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <div className="apply-head">
      <h2 className="apply-head__title">{t('dorm.apply.title')}</h2>
      <Button variant="ghost" onClick={onCancel}>{t('common.cancel')}</Button>
    </div>
  );

  if (loading) return <Card className="section-card">{header}<LoadingSkeleton rows={4} /></Card>;
  if (failed || !options) {
    return <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />;
  }
  if (semesters.length === 0 || options.buildings.length === 0) {
    return (
      <Card className="section-card">
        {header}
        <p className="cell-sub">{semesters.length === 0 ? t('dorm.portal.noOpenSemester') : t('dorm.portal.noBuildings')}</p>
      </Card>
    );
  }

  return (
    <div className="apply">
      <Card className="section-card apply__form">
        {header}

        <section className="apply-step">
          <h3 className="apply-step__title">
            <span className="apply-step__no">1</span>{t('dorm.apply.applicant')}
            <button type="button" className="apply-link apply-step__action" onClick={onEditProfile}>{t('dorm.apply.editProfile')}</button>
          </h3>
          <dl className="apply-facts">
            <div><dt>{t('dorm.portal.studentCode')}</dt><dd className="tabular-nums">{profile.studentCode}</dd></div>
            <div><dt>{t('dorm.portal.gender')}</dt><dd>{profile.gender ? t(`dorm.gender.${profile.gender}`) : '—'}</dd></div>
            <div><dt>{t('dorm.portal.faculty')}</dt><dd>{profile.faculty ?? '—'}</dd></div>
            <div><dt>{t('dorm.portal.phone')}</dt><dd className="tabular-nums">{profile.phone ?? '—'}</dd></div>
            <div className="apply-facts__wide"><dt>{t('dorm.portal.emergency')}</dt><dd>{profile.emergencyName ? `${profile.emergencyName} • ${profile.emergencyPhone}` : '—'}</dd></div>
          </dl>
        </section>

        <section className="apply-step">
          <h3 className="apply-step__title"><span className="apply-step__no">2</span>{t('dorm.apply.wish')}</h3>
          <p className="apply-label">{t('dorm.portal.semester')}</p>
          <div className="apply-choices" role="radiogroup" aria-label={t('dorm.portal.semester')}>
            {semesters.map((s) => (
              <button key={s.code} type="button" role="radio" aria-checked={s.code === semester?.code}
                className={`apply-choice ${s.code === semester?.code ? 'is-on' : ''}`} onClick={() => pick({ semester: s.code })}>
                <span className="apply-choice__main">{s.code}</span>
                <span className="apply-choice__sub tabular-nums">{formatDate(s.start)} – {formatDate(s.end)}</span>
              </button>
            ))}
          </div>

          {options.buildings.length > 1 && (
            <>
              <p className="apply-label">{t('dorm.portal.building')}</p>
              <div className="apply-choices" role="radiogroup" aria-label={t('dorm.portal.building')}>
                {options.buildings.map((b) => (
                  <button key={b.id} type="button" role="radio" aria-checked={b.id === building?.id}
                    className={`apply-choice ${b.id === building?.id ? 'is-on' : ''}`} onClick={() => pick({ buildingId: b.id, roomType: '' })}>
                    <span className="apply-choice__main">{b.name}</span>
                    <span className="apply-choice__sub">{t('dorm.apply.roomTypeCount', { count: b.roomTypes.length })}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="apply-label">{t('dorm.portal.roomType')}</p>
          <div className="apply-choices apply-choices--rooms" role="radiogroup" aria-label={t('dorm.portal.roomType')}>
            {(building?.roomTypes ?? []).map((r) => (
              <button key={r.type} type="button" role="radio" aria-checked={r.type === roomType?.type}
                className={`apply-choice apply-choice--room ${r.type === roomType?.type ? 'is-on' : ''}`} onClick={() => pick({ roomType: r.type })}>
                <span className="apply-choice__main">{t(`dorm.roomType.${r.type}`, { defaultValue: r.type })}</span>
                <span className="apply-choice__price tabular-nums">{range(r.priceFrom, r.priceTo, formatMoney)}<small>/{t('rooms.perMonthShort')}</small></span>
                <span className="apply-choice__sub">{t('dorm.apply.perRoom', { count: range(r.capacityFrom, r.capacityTo, String) })}</span>
                <span className={`apply-choice__free ${r.freeBeds === 0 ? 'is-out' : ''}`}>
                  {r.freeBeds > 0 ? t('dorm.apply.freeBeds', { count: r.freeBeds }) : t('dorm.apply.noFreeBeds')}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="apply-step">
          <h3 className="apply-step__title"><span className="apply-step__no">3</span>{t('dorm.apply.priority')}</h3>
          <div className="apply-options" role="radiogroup" aria-label={t('dorm.apply.priority')}>
            {priorityGroups.map((g) => (
              <label key={g} className={`apply-option ${choice.priorityGroup === g ? 'is-on' : ''}`}>
                <input type="radio" name="priority" value={g} checked={choice.priorityGroup === g} onChange={() => pick({ priorityGroup: g })} />
                <span>{t(`dorm.priority.${g}`)}</span>
              </label>
            ))}
          </div>
          <p className="apply-hint">{t('dorm.apply.priorityHint')}</p>
        </section>

        <section className="apply-step">
          <h3 className="apply-step__title"><span className="apply-step__no">4</span>{t('dorm.apply.confirm')}</h3>
          <div className="ui-field">
            <label className="ui-field__label" htmlFor="a-note">{t('dorm.apply.note')}</label>
            <textarea id="a-note" className="ui-input apply-note" rows={2} maxLength={300} value={choice.note}
              placeholder={t('dorm.apply.notePlaceholder')} onChange={(e) => pick({ note: e.target.value })} />
            <span className="apply-counter tabular-nums">{choice.note.length}/300</span>
          </div>
          <ul className="apply-rules">
            {(['rule1', 'rule2', 'rule3', 'rule4'] as const).map((k) => <li key={k}>{t(`dorm.apply.${k}`)}</li>)}
          </ul>
          <label className="apply-agree">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>{t('dorm.apply.agree')}</span>
          </label>
        </section>
      </Card>

      <aside className="apply__summary">
        <Card className="section-card apply-summary">
          <h3 className="apply-summary__title">{t('dorm.apply.summary')}</h3>
          <dl className="apply-summary__list">
            <dt>{t('dorm.portal.semester')}</dt><dd>{semester?.code ?? '—'}</dd>
            <dt>{t('dorm.portal.building')}</dt><dd>{building?.name ?? '—'}</dd>
            <dt>{t('dorm.portal.roomType')}</dt><dd>{roomType ? t(`dorm.roomType.${roomType.type}`, { defaultValue: roomType.type }) : '—'}</dd>
            <dt>{t('dorm.apply.priorityShort')}</dt><dd>{t(`dorm.priority.${choice.priorityGroup}`)}</dd>
          </dl>
          {roomType && (
            <div className="apply-summary__price">
              <span className="cell-sub">{t('dorm.apply.expectedPrice')}</span>
              <strong className="tabular-nums">{range(roomType.priceFrom, roomType.priceTo, formatMoney)}</strong>
            </div>
          )}
          <Button variant="primary" disabled={!canSubmit} onClick={() => void submit()}>{t('dorm.portal.submit')}</Button>
        </Card>
      </aside>
    </div>
  );
}
