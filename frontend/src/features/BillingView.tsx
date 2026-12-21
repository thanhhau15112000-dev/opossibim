import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  SearchInput,
  SegmentedTabs,
  Select,
  type TableColumn,
} from '../components/ui';
import { ELECTRIC_UNIT_PRICE, WATER_UNIT_PRICE } from '../data/mockData';
import { formatDate, formatMoney, todayVn } from '../lib/format';
import type { DormInvoice, Resident } from '../types/dorm';
import './features.css';

export interface BillingViewProps {
  invoices: DormInvoice[];
  residents: Resident[];
  onCreateInvoice: (invoice: Omit<DormInvoice, 'id'>) => void;
  onRecordCash: (id: string) => void;
}

type StatusFilter = 'unpaid' | 'paid' | 'all';

/** YYYY-MM shown as mm/yyyy. */
const monthLabel = (period: string) => period.split('-').reverse().join('/');

/** The month before the one that contains `day` (YYYY-MM-DD), as YYYY-MM. */
function previousMonth(day: string) {
  const [y, m] = day.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** Invoices for a month fall due on the 15th of the next month. */
function dueDateFor(period: string) {
  const [y, m] = period.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-15` : `${y}-${String(m + 1).padStart(2, '0')}-15`;
}

const isOverdue = (inv: DormInvoice, today: string) => inv.status === 'unpaid' && inv.dueDate < today;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

const utilityCost = (inv: Pick<DormInvoice, 'electricOld' | 'electricNew' | 'waterOld' | 'waterNew'>) => ({
  electric: Math.max(0, inv.electricNew - inv.electricOld) * ELECTRIC_UNIT_PRICE,
  water: Math.max(0, inv.waterNew - inv.waterOld) * WATER_UNIT_PRICE,
});

/** ADMIN fees: issue monthly invoices, see who still owes, record cash taken at the office. */
export function BillingView({ invoices, residents, onCreateInvoice, onRecordCash }: BillingViewProps) {
  const { t } = useTranslation();
  const today = todayVn();

  const periods = useMemo(
    () => [...new Set([previousMonth(today), ...invoices.map((i) => i.period)])].sort().reverse(),
    [invoices, today],
  );
  const [period, setPeriod] = useState(periods[0]);
  const [status, setStatus] = useState<StatusFilter>('unpaid');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const inPeriod = useMemo(() => invoices.filter((i) => i.period === period), [invoices, period]);

  const sum = useMemo(() => {
    const unpaid = inPeriod.filter((i) => i.status === 'unpaid');
    const add = (list: DormInvoice[]) => list.reduce((s, i) => s + i.totalAmount, 0);
    return {
      billed: add(inPeriod),
      collected: add(inPeriod.filter((i) => i.status === 'paid')),
      outstanding: add(unpaid),
      paidCount: inPeriod.length - unpaid.length,
      unpaidCount: unpaid.length,
      overdueCount: unpaid.filter((i) => isOverdue(i, today)).length,
    };
  }, [inPeriod, today]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inPeriod
      .filter((i) => status === 'all' || i.status === status)
      .filter((i) => !q || [i.studentName, i.roomCode, i.invoiceCode].some((v) => v.toLowerCase().includes(q)))
      .sort((a, b) => Number(isOverdue(b, today)) - Number(isOverdue(a, today)) || a.roomCode.localeCompare(b.roomCode));
  }, [inPeriod, status, query, today]);

  const selected = invoices.find((i) => i.id === selectedId) ?? null;

  const columns: TableColumn<DormInvoice>[] = [
    {
      key: 'student',
      header: t('billing.colStudent'),
      render: (inv) => (
        <div className="stack-col">
          <span className="cell-primary">{inv.studentName}</span>
          <span className="cell-sub">{t('billing.roomValue', { code: inv.roomCode })}</span>
        </div>
      ),
    },
    {
      key: 'code',
      header: t('billing.colInvoice'),
      render: (inv) => <span className="bill-code">{inv.invoiceCode}</span>,
    },
    {
      key: 'amount',
      header: t('billing.colAmount'),
      render: (inv) => <span className="cell-primary tabular-nums">{formatMoney(inv.totalAmount)}</span>,
    },
    {
      key: 'status',
      header: t('billing.colStatus'),
      render: (inv) => <InvoiceState invoice={inv} today={today} />,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (inv) => (
        <div className="table-action-group">
          {inv.status === 'unpaid' && (
            <Button size="sm" variant="outline" onClick={() => setSelectedId(inv.id)}>
              {t('billing.collectCash')}
            </Button>
          )}
          <button type="button" className="text-link-btn" onClick={() => setSelectedId(inv.id)}>
            {t('common.view')}
          </button>
        </div>
      ),
    },
  ];

  const recordCash = (inv: DormInvoice) => {
    onRecordCash(inv.id);
    toast.success(t('billing.toastCash', { code: inv.invoiceCode }));
    setSelectedId(null);
  };

  return (
    <div className="bill">
      <Card className="dash-todo bill-summary">
        <button type="button" className="dash-todo__cell" onClick={() => setStatus('all')}>
          <span className="dash-todo__label">{t('billing.toDate')}</span>
          <span className="dash-todo__value bill-summary__value">{formatMoney(sum.billed)}</span>
          <span className="dash-todo__hint">{t('billing.invoiceCount', { count: inPeriod.length })}</span>
        </button>
        <button type="button" className="dash-todo__cell" onClick={() => setStatus('paid')}>
          <span className="dash-todo__label">{t('billing.collected')}</span>
          <span className="dash-todo__value bill-summary__value">{formatMoney(sum.collected)}</span>
          <span className="dash-todo__hint">{t('billing.invoiceCount', { count: sum.paidCount })}</span>
        </button>
        <button type="button" className="dash-todo__cell" onClick={() => setStatus('unpaid')}>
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
            { value: 'unpaid', label: t('billing.filterUnpaid', { count: sum.unpaidCount }) },
            { value: 'paid', label: t('billing.filterPaid') },
            { value: 'all', label: t('billing.filterAll') },
          ]}
        />
        <Select
          aria-label={t('billing.periodLabel')}
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          options={periods.map((p) => ({ value: p, label: t('billing.periodValue', { value: monthLabel(p) }) }))}
        />
        <SearchInput
          bordered
          className="bill-toolbar__search"
          placeholder={t('billing.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button className="bill-toolbar__create" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
          {t('billing.createInvoice')}
        </Button>
      </div>

      <DataTable columns={columns} rows={rows} getRowKey={(inv) => inv.id} />

      <Modal
        open={Boolean(selected)}
        title={selected?.invoiceCode ?? ''}
        onClose={() => setSelectedId(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedId(null)}>{t('common.close')}</Button>
            {selected?.status === 'unpaid' && (
              <Button onClick={() => recordCash(selected)}>
                {t('billing.confirmCash', { amount: formatMoney(selected.totalAmount) })}
              </Button>
            )}
          </>
        }
      >
        {selected && <InvoiceDetail invoice={selected} today={today} />}
      </Modal>

      {createOpen && (
        <CreateInvoiceModal
          invoices={invoices}
          residents={residents}
          periodOptions={[previousMonth(today), today.slice(0, 7)]}
          onClose={() => setCreateOpen(false)}
          onCreate={(invoice) => {
            onCreateInvoice(invoice);
            setPeriod(invoice.period);
            setStatus('unpaid');
            setCreateOpen(false);
            toast.success(t('billing.toastCreated', { code: invoice.invoiceCode, amount: formatMoney(invoice.totalAmount) }));
          }}
        />
      )}
    </div>
  );
}

/** Unpaid: due date, in red once it has passed. Paid: how and when. */
function InvoiceState({ invoice, today }: { invoice: DormInvoice; today: string }) {
  const { t } = useTranslation();
  if (invoice.status === 'paid') {
    return (
      <div className="stack-col">
        <Badge tone="success">{t('invoiceStatus.paid')}</Badge>
        <span className="cell-sub">
          {t('billing.paidOn', { method: t(`paymentMethod.${invoice.paidVia ?? 'BANK'}`), date: formatDate(invoice.paidAt) })}
        </span>
      </div>
    );
  }
  const late = daysBetween(invoice.dueDate, today);
  return (
    <div className="stack-col">
      <Badge tone={late > 0 ? 'danger' : 'warning'}>{t('invoiceStatus.unpaid')}</Badge>
      <span className={late > 0 ? 'cell-sub bill-late' : 'cell-sub'}>
        {late > 0 ? t('billing.overdueDays', { count: late }) : t('billing.dueOn', { date: formatDate(invoice.dueDate) })}
      </span>
    </div>
  );
}

function InvoiceDetail({ invoice, today }: { invoice: DormInvoice; today: string }) {
  const { t } = useTranslation();
  const cost = utilityCost(invoice);
  return (
    <div className="bill-detail">
      <div className="bill-detail__head">
        <div className="stack-col">
          <span className="cell-primary">{invoice.studentName}</span>
          <span className="cell-sub">
            {t('billing.roomValue', { code: invoice.roomCode })} · {t('billing.periodValue', { value: monthLabel(invoice.period) })}
          </span>
        </div>
        <InvoiceState invoice={invoice} today={today} />
      </div>
      <dl className="bill-lines">
        <div><dt>{t('billing.roomFee')}</dt><dd>{formatMoney(invoice.roomFee)}</dd></div>
        <div>
          <dt>{t('billing.electricLine', { old: invoice.electricOld, new: invoice.electricNew, usage: invoice.electricNew - invoice.electricOld })}</dt>
          <dd>{formatMoney(cost.electric)}</dd>
        </div>
        <div>
          <dt>{t('billing.waterLine', { old: invoice.waterOld, new: invoice.waterNew, usage: invoice.waterNew - invoice.waterOld })}</dt>
          <dd>{formatMoney(cost.water)}</dd>
        </div>
        <div className="bill-lines__total"><dt>{t('billing.total')}</dt><dd>{formatMoney(invoice.totalAmount)}</dd></div>
      </dl>
    </div>
  );
}

interface CreateInvoiceModalProps {
  invoices: DormInvoice[];
  residents: Resident[];
  periodOptions: string[];
  onClose: () => void;
  onCreate: (invoice: Omit<DormInvoice, 'id'>) => void;
}

/** Readings carry over from the room's last invoice, so only the new ones are typed in. */
function CreateInvoiceModal({ invoices, residents, periodOptions, onClose, onCreate }: CreateInvoiceModalProps) {
  const { t } = useTranslation();
  const staying = residents.filter((r) => r.stayStatus === 'staying');
  const [residentId, setResidentId] = useState('');
  const [period, setPeriod] = useState(periodOptions[0]);
  const [roomFee, setRoomFee] = useState('');
  const [elecOld, setElecOld] = useState('');
  const [elecNew, setElecNew] = useState('');
  const [waterOld, setWaterOld] = useState('');
  const [waterNew, setWaterNew] = useState('');

  const resident = staying.find((r) => r.id === residentId);
  const last = resident ? invoices.find((i) => i.roomCode === resident.roomCode) : undefined;

  const pickResident = (id: string) => {
    setResidentId(id);
    const room = staying.find((r) => r.id === id)?.roomCode;
    const prev = invoices.find((i) => i.roomCode === room);
    setRoomFee(prev ? String(prev.roomFee) : '');
    setElecOld(prev ? String(prev.electricNew) : '');
    setWaterOld(prev ? String(prev.waterNew) : '');
    setElecNew('');
    setWaterNew('');
  };

  const nums = { fee: Number(roomFee), eOld: Number(elecOld), eNew: Number(elecNew), wOld: Number(waterOld), wNew: Number(waterNew) };
  const duplicate = Boolean(resident) && invoices.some((i) => i.residentId === residentId && i.period === period);
  const elecLow = elecNew !== '' && nums.eNew < nums.eOld;
  const waterLow = waterNew !== '' && nums.wNew < nums.wOld;
  const filled = [roomFee, elecOld, elecNew, waterOld, waterNew].every((v) => v !== '');
  const cost = utilityCost({ electricOld: nums.eOld, electricNew: nums.eNew, waterOld: nums.wOld, waterNew: nums.wNew });
  const totalAmount = filled ? nums.fee + cost.electric + cost.water : 0;
  const nonNegative = Object.values(nums).every((n) => n >= 0);
  const canSave = Boolean(resident) && filled && nonNegative && !duplicate && !elecLow && !waterLow;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resident || !canSave) return;
    const seq = invoices.filter((i) => i.period === period).length + 1;
    onCreate({
      invoiceCode: `KTX-${period.replace('-', '')}-${String(seq).padStart(3, '0')}`,
      period,
      residentId: resident.id,
      studentName: resident.name,
      roomCode: resident.roomCode,
      roomFee: nums.fee,
      electricOld: nums.eOld,
      electricNew: nums.eNew,
      waterOld: nums.wOld,
      waterNew: nums.wNew,
      totalAmount,
      dueDate: dueDateFor(period),
      status: 'unpaid',
    });
  };

  return (
    <Modal
      open
      title={t('billing.modalCreateTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" form="create-invoice-form" disabled={!canSave}>{t('common.save')}</Button>
        </>
      }
    >
      <form id="create-invoice-form" className="form-grid" onSubmit={submit}>
        <div className="settings-grid-2">
          <Select
            id="inv-resident"
            label={t('billing.fieldResident')}
            value={residentId}
            onChange={(e) => pickResident(e.target.value)}
            required
            options={[
              { value: '', label: t('billing.pickResident') },
              ...staying.map((r) => ({ value: r.id, label: `${r.name} · ${r.roomCode}` })),
            ]}
          />
          <Select
            id="inv-period"
            label={t('billing.periodLabel')}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            options={periodOptions.map((p) => ({ value: p, label: t('billing.periodValue', { value: monthLabel(p) }) }))}
          />
        </div>
        {duplicate && <span className="field-error">{t('billing.errorDuplicate', { value: monthLabel(period) })}</span>}

        <Input
          id="inv-room-fee"
          type="number"
          min={0}
          step={50000}
          label={t('billing.fieldRoomFee')}
          value={roomFee}
          onChange={(e) => setRoomFee(e.target.value)}
          required
        />

        <div className="settings-grid-2">
          <ReadingField
            id="inv-elec"
            oldLabel={t('billing.fieldElecOld')}
            newLabel={t('billing.fieldElecNew')}
            carried={Boolean(last)}
            oldValue={elecOld}
            newValue={elecNew}
            onOld={setElecOld}
            onNew={setElecNew}
            low={elecLow}
          />
          <ReadingField
            id="inv-water"
            oldLabel={t('billing.fieldWaterOld')}
            newLabel={t('billing.fieldWaterNew')}
            carried={Boolean(last)}
            oldValue={waterOld}
            newValue={waterNew}
            onOld={setWaterOld}
            onNew={setWaterNew}
            low={waterLow}
          />
        </div>

        <div className="bill-lines__total bill-preview">
          <span>{t('billing.total')}</span>
          <span className="tabular-nums">{filled ? formatMoney(totalAmount) : '—'}</span>
        </div>
      </form>
    </Modal>
  );
}

interface ReadingFieldProps {
  id: string;
  oldLabel: string;
  newLabel: string;
  carried: boolean;
  oldValue: string;
  newValue: string;
  onOld: (v: string) => void;
  onNew: (v: string) => void;
  low: boolean;
}

/** The first invoice of a room records the starting reading; later ones only take the new reading. */
function ReadingField({ id, oldLabel, newLabel, carried, oldValue, newValue, onOld, onNew, low }: ReadingFieldProps) {
  const { t } = useTranslation();
  return (
    <div className="stack-col">
      {!carried && (
        <Input id={`${id}-old`} type="number" min={0} label={oldLabel} value={oldValue} onChange={(e) => onOld(e.target.value)} required />
      )}
      <Input id={`${id}-new`} type="number" min={0} label={newLabel} value={newValue} onChange={(e) => onNew(e.target.value)} required />
      {carried && <span className="cell-sub tabular-nums">{t('billing.lastReading', { value: oldValue })}</span>}
      {low && <span className="field-error">{t('billing.errorIndex')}</span>}
    </div>
  );
}
