import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  InkTabs,
  Input,
  LoadingSkeleton,
  Modal,
  SearchInput,
  SegmentedTabs, Swap,
  Select,
  type TableColumn,
} from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDateTime, formatMoney, monthLabel, pastMonths, todayVn } from '../lib/format';
import type {
  BankTransactionDto, ClosePeriodResultDto, InvoiceDetailDto, InvoiceDto, PaymentEventDto, PeriodDto, PeriodRoomDto,
} from '../types/dorm';
import { InvoiceLines, InvoiceStateText, PaymentTimeline } from './InvoiceParts';
import './features.css';

type Tab = 'invoices' | 'close' | 'reconcile';

/** ADMIN fees: close a month's meter readings into invoices, follow who has paid, reconcile held transfers. */
export function BillingView() {
  const { t } = useTranslation();
  const today = todayVn();
  // The dashboard links straight to a tab, and for an invoice to its month and detail.
  const link = useLocation().state as { tab?: Tab; month?: string; invoiceId?: string } | null;
  // An overdue invoice can be older than the twelve months the picker offers.
  const recent = pastMonths(today, 12);
  const months = link?.month && !recent.includes(link.month) ? [...recent, link.month] : recent;
  const [tab, setTab] = useState<Tab>(link?.tab ?? 'invoices');
  const [month, setMonth] = useState(link?.month ?? months[0]);
  // Held here so that switching tabs does not reopen an invoice already closed.
  const [openId, setOpenId] = useState<string | null>(link?.invoiceId ?? null);
  const review = useApiData<BankTransactionDto[]>('/api/bank-transactions?status=REVIEW');

  return (
    <div className="bill">
      <InkTabs
        ariaLabel={t('billing.tabsLabel')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'invoices', label: t('billing.tabInvoices') },
          { value: 'close', label: t('billing.tabClose') },
          { value: 'reconcile', label: t('billing.tabReconcile'), count: review.data?.length },
        ]}
      />
      {tab === 'invoices' && (
        <InvoicesTab
          month={month} months={months} onMonth={setMonth} today={today} openId={openId} onOpen={setOpenId}
        />
      )}
      {tab === 'close' && (
        <ClosePeriodTab key={month} month={month} months={months} onMonth={setMonth} onClosed={() => setTab('invoices')} />
      )}
      {tab === 'reconcile' && <ReconcileTab onChanged={review.reload} />}
    </div>
  );
}

type StatusFilter = 'UNPAID' | 'PAID' | 'all';

function InvoicesTab({ month, months, onMonth, today, openId, onOpen }: {
  month: string; months: string[]; onMonth: (m: string) => void; today: string;
  openId: string | null; onOpen: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<InvoiceDto[]>(`/api/invoices?month=${month}`);
  const [status, setStatus] = useState<StatusFilter>('UNPAID');
  const [query, setQuery] = useState('');
  const invoices = useMemo(() => data ?? [], [data]);

  const sum = useMemo(() => {
    const unpaid = invoices.filter((i) => i.status === 'UNPAID');
    const add = (list: InvoiceDto[]) => list.reduce((s, i) => s + i.totalAmount, 0);
    return {
      billed: add(invoices),
      collected: add(invoices.filter((i) => i.status === 'PAID')),
      outstanding: add(unpaid),
      paidCount: invoices.length - unpaid.length,
      unpaidCount: unpaid.length,
      overdueCount: unpaid.filter((i) => i.dueDate < today).length,
    };
  }, [invoices, today]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices
      .filter((i) => status === 'all' || i.status === status)
      .filter((i) => !q || [i.studentName, i.studentCode, i.roomCodes ?? '', i.invoiceCode]
        .some((v) => v.toLowerCase().includes(q)));
  }, [invoices, status, query]);

  const columns: TableColumn<InvoiceDto>[] = [
    {
      key: 'student',
      header: t('billing.colStudent'),
      render: (inv) => (
        <div className="stack-col">
          <span className="cell-primary">{inv.studentName}</span>
          <span className="cell-sub">{inv.studentCode} · {t('billing.roomValue', { code: inv.roomCodes ?? '—' })}</span>
        </div>
      ),
    },
    { key: 'code', header: t('billing.colInvoice'), render: (inv) => <span className="bill-code">{inv.invoiceCode}</span> },
    {
      key: 'amount',
      header: t('billing.colAmount'),
      render: (inv) => <span className="cell-primary tabular-nums">{formatMoney(inv.totalAmount)}</span>,
    },
    {
      key: 'status',
      header: t('billing.colStatus'),
      render: (inv) => (
        <div className="stack-col">
          <Badge tone={inv.status === 'PAID' ? 'success' : 'warning'}>{t(`invoice.status.${inv.status}`)}</Badge>
          {inv.status === 'UNPAID' && inv.claimedAt
            ? <span className="cell-sub">{t('billing.claimed', { time: formatDateTime(inv.claimedAt) })}</span>
            : <InvoiceStateText {...inv} today={today} />}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (inv) => (
        <button type="button" className="text-link-btn" onClick={() => onOpen(inv.id)}>{t('common.view')}</button>
      ),
    },
  ];

  return (
    <>
      <Card className="dash-todo bill-summary">
        <button type="button" className="dash-todo__cell" onClick={() => setStatus('all')}>
          <span className="dash-todo__label">{t('billing.toDate')}</span>
          <span className="dash-todo__value bill-summary__value">{formatMoney(sum.billed)}</span>
          <span className="dash-todo__hint">{t('billing.invoiceCount', { count: invoices.length })}</span>
        </button>
        <button type="button" className="dash-todo__cell" onClick={() => setStatus('PAID')}>
          <span className="dash-todo__label">{t('billing.collected')}</span>
          <span className="dash-todo__value bill-summary__value">{formatMoney(sum.collected)}</span>
          <span className="dash-todo__hint">{t('billing.invoiceCount', { count: sum.paidCount })}</span>
        </button>
        <button type="button" className="dash-todo__cell" onClick={() => setStatus('UNPAID')}>
          <span className="dash-todo__label">{t('billing.outstanding')}</span>
          <span className={`dash-todo__value bill-summary__value${sum.overdueCount ? ' is-due' : ''}`}>
            {formatMoney(sum.outstanding)}
          </span>
          <span className="dash-todo__hint">
            {sum.overdueCount
              ? t('billing.outstandingHint', { count: sum.unpaidCount, overdue: sum.overdueCount })
              : t('billing.invoiceCount', { count: sum.unpaidCount })}
          </span>
        </button>
        {sum.billed > 0 && (
          <div className="bill-summary__bar" aria-hidden="true">
            <span style={{ width: `${(sum.collected / sum.billed) * 100}%` }} />
          </div>
        )}
      </Card>

      <div className="bill-toolbar">
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          options={[
            { value: 'UNPAID', label: t('billing.filterUnpaid', { count: sum.unpaidCount }) },
            { value: 'PAID', label: t('billing.filterPaid') },
            { value: 'all', label: t('billing.filterAll') },
          ]}
        />
        <MonthSelect month={month} months={months} onMonth={onMonth} />
        <SearchInput
          bordered
          className="bill-toolbar__search"
          placeholder={t('billing.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {loading ? <LoadingSkeleton /> : failed && !data ? (
        <EmptyState title={t('apiErrors.GENERIC')} action={<Button variant="outline" onClick={reload}>{t('common.retry')}</Button>} />
      ) : invoices.length === 0 ? (
        <EmptyState title={t('billing.emptyMonth', { value: monthLabel(month) })} description={t('billing.emptyMonthHint')} />
      ) : (
        <DataTable columns={columns} rows={rows} getRowKey={(inv) => inv.id} emptyText={t('billing.noMatch')} />
      )}

      {openId && <InvoiceModal id={openId} onClose={() => onOpen(null)} onPaid={reload} />}
    </>
  );
}

function MonthSelect({ month, months, onMonth }: { month: string; months: string[]; onMonth: (m: string) => void }) {
  const { t } = useTranslation();
  return (
    <Select
      aria-label={t('billing.periodLabel')}
      value={month}
      onChange={(e) => onMonth(e.target.value)}
      // The next month to close can be older than the listed ones; it still has to show as selected.
      options={(months.includes(month) ? months : [...months, month])
        .map((m) => ({ value: m, label: t('billing.periodValue', { value: monthLabel(m) }) }))}
    />
  );
}

/** One invoice: its lines, the payment trace, and cash taken at the office. */
function InvoiceModal({ id, onClose, onPaid }: { id: string; onClose: () => void; onPaid: () => void }) {
  const { t } = useTranslation();
  const { data, reload } = useApiData<InvoiceDetailDto>(`/api/invoices/${id}`);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const recordCash = async () => {
    setBusy(true);
    try {
      await apiClient.post(`/api/invoices/${id}/cash-payment`, {});
      toast.success(t('billing.toastCash', { code: data?.invoiceCode }));
      reload();
      onPaid();
      setConfirming(false);
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={data?.invoiceCode ?? ''}
      height={640}
      onClose={onClose}
      footer={
        // Cancel takes the width and place of the button that opened the step, so a double click cannot record cash.
        <Swap active={data?.status !== 'UNPAID' ? 'close' : confirming ? 'confirm' : 'ask'} views={{
          close: <Button variant="outline" onClick={onClose}>{t('common.close')}</Button>,
          ask: <Button variant="outline" onClick={() => setConfirming(true)}>{t('billing.collectCash')}</Button>,
          confirm: (
            <>
              <Button onClick={recordCash} disabled={busy}>
                {t('billing.confirmCash', { amount: formatMoney(data?.totalAmount ?? 0) })}
              </Button>
              <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>
                <Swap<'cancel' | 'sizer'> active="cancel" views={{ cancel: t('common.cancel'), sizer: t('billing.collectCash') }} />
              </Button>
            </>
          ),
        }} />
      }
    >
      {!data ? <LoadingSkeleton rows={3} /> : (
        <div className="bill-detail">
          <div className="bill-detail__head">
            <div className="stack-col">
              <span className="cell-primary">{data.studentName}</span>
              <span className="cell-sub">{data.studentCode} · {t('billing.periodValue', { value: monthLabel(data.month) })}</span>
            </div>
            <Badge tone={data.status === 'PAID' ? 'success' : 'warning'}>{t(`invoice.status.${data.status}`)}</Badge>
          </div>
          <InvoiceLines items={data.items} total={data.totalAmount} />
          <section className="stack-col" aria-label={t('invoice.traceTitle')}>
            <h3 className="pay-section-title">{t('invoice.traceTitle')}</h3>
            <PaymentTimeline events={data.events} />
          </section>
        </div>
      )}
    </Modal>
  );
}

interface Draft { electricOld: string; waterOld: string; electricNew: string; waterNew: string }
const emptyDraft: Draft = { electricOld: '', waterOld: '', electricNew: '', waterNew: '' };
const num = (value: string) => (value.trim() === '' ? null : Number(value));

/** Problems with one room's numbers, or null when it is ready. */
function rowError(room: PeriodRoomDto, draft: Draft) {
  const eOld = room.electricOld ?? num(draft.electricOld);
  const wOld = room.waterOld ?? num(draft.waterOld);
  const eNew = num(draft.electricNew);
  const wNew = num(draft.waterNew);
  if ([eOld, wOld, eNew, wNew].some((v) => v === null || Number.isNaN(v) || v < 0)) return 'missing';
  if (eNew! < eOld! || wNew! < wOld!) return 'lower';
  return null;
}

/** Month end: one row per room, previous readings carried over, then every invoice issued at once. */
function ClosePeriodTab({ month, months, onMonth, onClosed }: {
  month: string; months: string[]; onMonth: (m: string) => void; onClosed: () => void;
}) {
  const { t } = useTranslation();
  const { data, loading, failed, reload } = useApiData<PeriodDto>(`/api/invoices/period?month=${month}`);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ClosePeriodResultDto | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);

  const rooms = useMemo(() => data?.rooms ?? [], [data]);
  const draftOf = (roomId: string) => drafts[roomId] ?? emptyDraft;
  const setField = (roomId: string, field: keyof Draft, value: string) =>
    setDrafts((prev) => ({ ...prev, [roomId]: { ...(prev[roomId] ?? emptyDraft), [field]: value } }));

  const errors = useMemo(
    () => Object.fromEntries(rooms.map((r) => [r.roomId, rowError(r, drafts[r.roomId] ?? emptyDraft)])),
    [rooms, drafts],
  );
  const ready = rooms.filter((r) => !errors[r.roomId]).length;

  const estimate = useMemo(() => {
    if (!data?.rate) return 0;
    const { electricPrice, waterPrice } = data.rate;
    return rooms.reduce((sum, r) => {
      if (errors[r.roomId]) return sum;
      const d = drafts[r.roomId] ?? emptyDraft;
      const e = num(d.electricNew)! - (r.electricOld ?? num(d.electricOld)!);
      const w = num(d.waterNew)! - (r.waterOld ?? num(d.waterOld)!);
      return sum + Math.round(e * electricPrice) + Math.round(w * waterPrice);
    }, 0);
  }, [data, rooms, drafts, errors]);

  /** Enter moves down the column, like a spreadsheet, so a whole floor is typed without the mouse. */
  const moveDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const input = event.currentTarget;
    const all = [...(tableRef.current?.querySelectorAll<HTMLInputElement>(`input[data-col="${input.dataset.col}"]`) ?? [])];
    all[all.indexOf(input) + 1]?.focus();
  };

  const submit = async () => {
    setShowErrors(true);
    if (!data?.rate || ready !== rooms.length) return;
    setBusy(true);
    try {
      const readings = rooms.map((r) => {
        const d = draftOf(r.roomId);
        return {
          roomId: r.roomId,
          ...(r.electricOld === null ? { electricOld: num(d.electricOld)! } : {}),
          ...(r.waterOld === null ? { waterOld: num(d.waterOld)! } : {}),
          electricNew: num(d.electricNew)!,
          waterNew: num(d.waterNew)!,
        };
      });
      const res = await apiClient.post<{ data: ClosePeriodResultDto }>('/api/invoices/period', { month, readings });
      setResult(res.data);
      toast.success(t('billing.close.toastDone', { count: res.data.invoices, value: monthLabel(month) }));
      reload();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  const meter = (room: PeriodRoomDto, kind: 'electric' | 'water') => {
    const d = draftOf(room.roomId);
    const old = kind === 'electric' ? room.electricOld : room.waterOld;
    const oldKey = kind === 'electric' ? 'electricOld' : 'waterOld';
    const newKey = kind === 'electric' ? 'electricNew' : 'waterNew';
    const used = (num(d[newKey]) ?? NaN) - (old ?? num(d[oldKey]) ?? NaN);
    return (
      <div className="close-meter">
        {old === null ? (
          <input
            className="close-input close-input--first"
            inputMode="decimal"
            data-col={oldKey}
            aria-label={t(`billing.close.${oldKey}`, { room: room.roomCode })}
            placeholder={t('billing.close.firstReading')}
            value={d[oldKey]}
            onChange={(e) => setField(room.roomId, oldKey, e.target.value)}
            onKeyDown={moveDown}
          />
        ) : <span className="close-old tabular-nums">{old}</span>}
        <span className="close-arrow" aria-hidden="true">→</span>
        <input
          className="close-input"
          inputMode="decimal"
          data-col={newKey}
          aria-label={t(`billing.close.${newKey}`, { room: room.roomCode })}
          value={d[newKey]}
          onChange={(e) => setField(room.roomId, newKey, e.target.value)}
          onKeyDown={moveDown}
        />
        <span className="close-used tabular-nums">{Number.isFinite(used) && used >= 0 ? `+${used}` : ''}</span>
      </div>
    );
  };

  if (loading) return <LoadingSkeleton />;
  if (failed && !data) {
    return <EmptyState title={t('apiErrors.GENERIC')} action={<Button variant="outline" onClick={reload}>{t('common.retry')}</Button>} />;
  }
  if (!data) return null;
  const nextMonth = !data.closed && data.nextMonth !== month ? data.nextMonth : null;
  // A month older than the next one to close can never be closed: a later month already is.
  const tooOld = nextMonth !== null && month < nextMonth;

  return (
    <div className="close">
      <div className="bill-toolbar">
        <MonthSelect month={month} months={months} onMonth={onMonth} />
        <RateLine key={`${month}-${data.rate?.id ?? 'none'}`} period={data} onSaved={reload} />
      </div>

      {data.closed ? (
        <Card className="close-done">
          <div className="stack-col">
            <span className="cell-primary">{t('billing.close.closedTitle', { value: monthLabel(month) })}</span>
            {result && result.unbilled.length > 0 && (
              <span className="cell-sub bill-late">
                {t('billing.close.unbilled', {
                  rooms: result.unbilled.map((u) => `${u.roomCode} (${formatMoney(u.amount)})`).join(', '),
                })}
              </span>
            )}
          </div>
          <Button variant="outline" onClick={onClosed}>{t('billing.close.seeInvoices')}</Button>
        </Card>
      ) : nextMonth ? (
        <Card className="close-done">
          <div className="stack-col">
            <span className="cell-primary">
              {tooOld
                ? t('billing.close.pastTitle', { value: monthLabel(month) })
                : t('billing.close.orderTitle', { value: monthLabel(nextMonth) })}
            </span>
            <span className="cell-sub">{t(tooOld ? 'billing.close.pastHint' : 'billing.close.orderHint')}</span>
          </div>
          {!tooOld && nextMonth <= months[0] && (
            <Button variant="outline" onClick={() => onMonth(nextMonth)}>
              {t('billing.close.goNext', { value: monthLabel(nextMonth) })}
            </Button>
          )}
        </Card>
      ) : rooms.length === 0 ? (
        <EmptyState title={t('billing.close.noRooms', { value: monthLabel(month) })} />
      ) : (
        <>
          <Card className="close-table-wrap">
            <table ref={tableRef} className="close-table">
              <thead>
                <tr>
                  <th scope="col">{t('billing.close.colRoom')}</th>
                  <th scope="col">{t('billing.close.colElectric')}</th>
                  <th scope="col">{t('billing.close.colWater')}</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((room) => {
                  const error = showErrors ? errors[room.roomId] : null;
                  return (
                    <tr key={room.roomId} className={error ? 'has-error' : undefined}>
                      <th scope="row">
                        <span className="cell-primary">{room.roomCode}</span>
                        <span className="cell-sub">
                          {room.residents
                            ? t('billing.close.residents', { count: room.residents })
                            : t('billing.close.empty')}
                        </span>
                        {error && <span className="close-error">{t(`billing.close.error_${error}`)}</span>}
                      </th>
                      <td>{meter(room, 'electric')}</td>
                      <td>{meter(room, 'water')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <div className="close-bar">
            <span className="cell-sub tabular-nums">
              {t('billing.close.progress', { ready, total: rooms.length })}
              {estimate > 0 && ` · ${t('billing.close.estimate', { amount: formatMoney(estimate) })}`}
            </span>
            <Button onClick={submit} disabled={busy || !data.rate}>
              {t('billing.close.submit', { value: monthLabel(month) })}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** The unit prices that apply to the month, with a short form to set new ones from a given month. */
function RateLine({ period, onSaved }: { period: PeriodDto; onSaved: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(!period.rate);
  const [from, setFrom] = useState(period.month);
  const [electric, setElectric] = useState(String(period.rate?.electricPrice ?? ''));
  const [water, setWater] = useState(String(period.rate?.waterPrice ?? ''));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await apiClient.post('/api/utility-rates', {
        effectiveFrom: `${from}-01`, electricPrice: Number(electric), waterPrice: Number(water),
      });
      toast.success(t('billing.rate.toastSaved'));
      setOpen(false);
      onSaved();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  if (!open && period.rate) {
    return (
      <div className="rate-line">
        <span className="cell-sub tabular-nums">
          {t('billing.rate.current', {
            electric: formatMoney(period.rate.electricPrice), water: formatMoney(period.rate.waterPrice),
          })}
        </span>
        <button type="button" className="text-link-btn" onClick={() => setOpen(true)}>{t('billing.rate.change')}</button>
      </div>
    );
  }

  return (
    <form className="rate-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      {!period.rate && <span className="cell-sub bill-late rate-form__note">{t('billing.rate.missing')}</span>}
      <Input id="rate-from" type="month" label={t('billing.rate.from')} value={from} onChange={(e) => setFrom(e.target.value)} required />
      <Input id="rate-electric" inputMode="numeric" label={t('billing.rate.electric')} value={electric}
        onChange={(e) => setElectric(e.target.value.replace(/\D/g, ''))} required />
      <Input id="rate-water" inputMode="numeric" label={t('billing.rate.water')} value={water}
        onChange={(e) => setWater(e.target.value.replace(/\D/g, ''))} required />
      <div className="rate-form__actions">
        {period.rate && <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>}
        <Button type="submit" disabled={busy || !electric || !water || !from}>{t('common.save')}</Button>
      </div>
    </form>
  );
}

type TxStatus = BankTransactionDto['status'];

/** Transfers the webhook could not tie to an invoice: match them by hand or close them with a reason. */
function ReconcileTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<TxStatus>('REVIEW');
  const { data, loading, reload } = useApiData<BankTransactionDto[]>(`/api/bank-transactions?status=${status}`);
  const [traceId, setTraceId] = useState<string | null>(null);
  const done = () => {
    reload();
    onChanged();
  };

  return (
    <>
      <div className="bill-toolbar">
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          options={[
            { value: 'REVIEW', label: t('billing.rec.filterReview') },
            { value: 'MATCHED', label: t('billing.rec.filterMatched') },
            { value: 'CLOSED', label: t('billing.rec.filterClosed') },
          ]}
        />
      </div>
      {loading ? <LoadingSkeleton /> : !data?.length ? (
        <EmptyState title={t(`billing.rec.empty_${status}`)} />
      ) : (
        <ul className="rec-list">
          {data.map((tx) => (
            <TransactionCard key={tx.id} tx={tx} onDone={done} onTrace={() => setTraceId(tx.id)} />
          ))}
        </ul>
      )}
      {traceId && <TraceModal id={traceId} onClose={() => setTraceId(null)} />}
    </>
  );
}

function TransactionCard({ tx, onDone, onTrace }: { tx: BankTransactionDto; onDone: () => void; onTrace: () => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'match' | 'close' | null>(null);
  const [code, setCode] = useState(tx.suggestedCode ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const amountDiffers = tx.suggestedAmount !== null && tx.suggestedAmount !== tx.amount;

  const send = async () => {
    if (note.trim().length < 3) {
      setError(t('billing.rec.noteRequired'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'match') {
        await apiClient.post(`/api/bank-transactions/${tx.id}/match`, { invoiceCode: code.trim(), note: note.trim() });
        toast.success(t('billing.rec.toastMatched', { code: code.trim().toUpperCase() }));
      } else {
        await apiClient.post(`/api/bank-transactions/${tx.id}/close`, { note: note.trim() });
        toast.success(t('billing.rec.toastClosed'));
      }
      onDone();
    } catch (err) {
      setError(apiErrorMessage(t, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`rec-card rec-card--${tx.status.toLowerCase()}`}>
      <div className="rec-card__main">
        <div className="rec-card__meta tabular-nums">
          <span>{formatDateTime(tx.receivedAt)}</span>
          <span>#{tx.sepayId}</span>
        </div>
        <p className="rec-card__desc">{tx.description || '—'}</p>
        {tx.status === 'REVIEW' && tx.suggestedCode && (
          <span className={`cell-sub${amountDiffers ? ' bill-late' : ''}`}>
            {amountDiffers
              ? t('billing.rec.suggestMismatch', { code: tx.suggestedCode, amount: formatMoney(tx.suggestedAmount!) })
              : t('billing.rec.suggest', { code: tx.suggestedCode })}
          </span>
        )}
        {tx.status !== 'REVIEW' && (
          <span className="cell-sub">
            {tx.invoiceCode && `${tx.invoiceCode} · `}
            {tx.reviewNote ?? t('billing.rec.auto')}
            {tx.reviewedBy && ` · ${tx.reviewedBy}`}
          </span>
        )}
      </div>
      <div className="rec-card__side">
        <span className="rec-card__amount tabular-nums">{formatMoney(tx.amount)}</span>
        <div className="table-action-group">
          <button type="button" className="text-link-btn" onClick={onTrace}>{t('billing.rec.trace')}</button>
          {tx.status === 'REVIEW' && !mode && (
            <>
              <Button size="sm" variant="outline" onClick={() => setMode('close')}>{t('billing.rec.close')}</Button>
              <Button size="sm" onClick={() => setMode('match')}>{t('billing.rec.match')}</Button>
            </>
          )}
        </div>
      </div>
      {mode && (
        <form className="rec-card__panel" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {mode === 'match' && (
            <Input id={`code-${tx.id}`} label={t('billing.rec.invoiceCode')} value={code}
              onChange={(e) => { setCode(e.target.value); setError(''); }} required autoFocus />
          )}
          <Input id={`note-${tx.id}`} label={t(mode === 'match' ? 'billing.rec.noteMatch' : 'billing.rec.noteClose')}
            value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} maxLength={300}
            autoFocus={mode === 'close'} />
          <span className="rec-card__error field-error--slot" role="alert">{error}</span>
          <div className="rate-form__actions">
            <Button type="button" variant="outline" onClick={() => { setMode(null); setError(''); }} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={busy}>{t(mode === 'match' ? 'billing.rec.confirmMatch' : 'billing.rec.confirmClose')}</Button>
          </div>
        </form>
      )}
    </li>
  );
}

function TraceModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { data } = useApiData<PaymentEventDto[]>(`/api/bank-transactions/${id}/events`);
  return (
    <Modal open title={t('invoice.traceTitle')} height={440} onClose={onClose}>
      {!data ? <LoadingSkeleton rows={3} /> : <PaymentTimeline events={data} />}
    </Modal>
  );
}
