import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Droplets,
  Plus,
  QrCode,
  Wallet,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  SearchInput,
  SegmentedTabs,
  Select,
  type BadgeTone,
} from '../components/ui';
import { ELECTRIC_UNIT_PRICE, WATER_UNIT_PRICE } from '../data/mockData';
import type { DormInvoice, InvoiceStatus, Resident } from '../types/student';
import './features.css';

export interface TuitionViewProps {
  invoices: DormInvoice[];
  residents: Resident[];
  onCreateInvoice: (invoice: Omit<DormInvoice, 'id'>) => void;
  onMarkPaid: (id: string) => void;
  onRecordPayment?: (id: string, amount: number) => void;
  onSendReminder?: (invoice: DormInvoice) => void;
}

type BillingFilter = 'all' | 'debt' | 'paid';

const invoiceToneMap: Record<InvoiceStatus, BadgeTone> = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
};

const VIETQR_BANK_ID = 'VCB';
const VIETQR_ACCOUNT_NO = '1023456789';
const VIETQR_ACCOUNT_NAME = 'OPOSSIBIM KTX';

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

const buildVietQrUrl = (invoice: DormInvoice) => {
  const remaining = Math.max(0, invoice.totalAmount - invoice.paidAmount);
  const addInfo = `KTX ${invoice.invoiceCode}`;
  return `https://img.vietqr.io/image/${VIETQR_BANK_ID}-${VIETQR_ACCOUNT_NO}-compact2.png?amount=${remaining}&addInfo=${encodeURIComponent(addInfo)}&accountName=${encodeURIComponent(VIETQR_ACCOUNT_NAME)}`;
};

export function TuitionView({
  invoices,
  residents,
  onCreateInvoice,
  onMarkPaid,
  onRecordPayment,
  onSendReminder,
}: TuitionViewProps) {
  const { t } = useTranslation();
  const [tbodyRef] = useAutoAnimate<HTMLTableSectionElement>({ duration: 220 });

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [billingFilter, setBillingFilter] = useState<BillingFilter>('all');

  // Detail & VietQR Payment Modal
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [partialAmountInput, setPartialAmountInput] = useState('');
  const [copied, setCopied] = useState(false);

  // Create Invoice Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedResidentId, setSelectedResidentId] = useState<string>('manual');
  const [studentName, setStudentName] = useState('');
  const [roomCode, setRoomCode] = useState('A-102');
  const [period, setPeriod] = useState('12/2026');
  const [roomFee, setRoomFee] = useState('800000');
  const [electricOld, setElectricOld] = useState('100');
  const [electricNew, setElectricNew] = useState('125');
  const [waterOld, setWaterOld] = useState('20');
  const [waterNew, setWaterNew] = useState('24');

  const selected = useMemo(
    () => invoices.find((inv) => inv.id === selectedId) ?? null,
    [invoices, selectedId],
  );

  // Period dropdown options
  const periodOptions = useMemo(() => {
    const unique = Array.from(new Set(['12/2026', '11/2026', ...invoices.map((i) => i.period)]));
    return [
      { value: 'all', label: t('billing.allPeriods') },
      ...unique.map((p) => ({ value: p, label: `${t('billing.periodPrefix')} ${p}` })),
    ];
  }, [invoices, t]);

  // Financial KPIs
  const kpis = useMemo(() => {
    const totalBilled = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
    const totalCollected = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
    const partialPending = invoices
      .filter((i) => i.status === 'partial')
      .reduce((sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount), 0);
    const totalOutstanding = invoices.reduce(
      (sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount),
      0,
    );
    const collectionPct =
      totalBilled > 0 ? ((totalCollected / totalBilled) * 100).toFixed(1) : '0.0';
    const debtCount = invoices.filter((i) => i.status !== 'paid').length;
    const partialCount = invoices.filter((i) => i.status === 'partial').length;

    return {
      totalCollected,
      partialPending,
      totalOutstanding,
      collectionPct,
      debtCount,
      partialCount,
    };
  }, [invoices]);

  const visibleInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (periodFilter !== 'all' && inv.period !== periodFilter) return false;
      if (billingFilter === 'debt' && inv.status === 'paid') return false;
      if (billingFilter === 'paid' && inv.status !== 'paid') return false;
      if (!q) return true;
      return (
        inv.studentName.toLowerCase().includes(q) ||
        inv.invoiceCode.toLowerCase().includes(q) ||
        inv.roomCode.toLowerCase().includes(q)
      );
    });
  }, [invoices, periodFilter, billingFilter, searchQuery]);

  // Real-time invoice preview calculation
  const liveCalc = useMemo(() => {
    const rFee = Math.max(0, Number(roomFee) || 0);
    const eOld = Number(electricOld) || 0;
    const eNew = Number(electricNew) || 0;
    const wOld = Number(waterOld) || 0;
    const wNew = Number(waterNew) || 0;

    const electricInvalid = eNew < eOld;
    const waterInvalid = wNew < wOld;
    const electricUsage = Math.max(0, eNew - eOld);
    const waterUsage = Math.max(0, wNew - wOld);
    const electricFee = electricUsage * ELECTRIC_UNIT_PRICE;
    const waterFee = waterUsage * WATER_UNIT_PRICE;
    const total = rFee + electricFee + waterFee;

    return {
      rFee,
      electricUsage,
      waterUsage,
      electricFee,
      waterFee,
      total,
      electricInvalid,
      waterInvalid,
      hasError: electricInvalid || waterInvalid,
    };
  }, [roomFee, electricOld, electricNew, waterOld, waterNew]);

  const handleSelectResidentForInvoice = (resId: string) => {
    setSelectedResidentId(resId);
    if (resId === 'manual') return;
    const found = residents.find((r) => r.id === resId);
    if (!found) return;
    setStudentName(found.name);
    setRoomCode(found.roomCode);

    // Auto-fill old meter readings from latest invoice of same room
    const latestRoomInvoice = invoices.find((inv) => inv.roomCode === found.roomCode);
    if (latestRoomInvoice) {
      setRoomFee(String(latestRoomInvoice.roomFee));
      setElectricOld(String(latestRoomInvoice.electricNew));
      setElectricNew(String(latestRoomInvoice.electricNew + 20));
      setWaterOld(String(latestRoomInvoice.waterNew));
      setWaterNew(String(latestRoomInvoice.waterNew + 3));
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (liveCalc.hasError) {
      toast.error(t('billing.errorIndex'));
      return;
    }

    const code = `KTX-${period.replace('/', '')}-${String(invoices.length + 1).padStart(3, '0')}`;
    onCreateInvoice({
      invoiceCode: code,
      period,
      studentName: studentName.trim() || t('billing.defaultResident'),
      roomCode: roomCode.trim(),
      roomFee: liveCalc.rFee,
      electricOld: Number(electricOld) || 0,
      electricNew: Number(electricNew) || 0,
      waterOld: Number(waterOld) || 0,
      waterNew: Number(waterNew) || 0,
      totalAmount: liveCalc.total,
      paidAmount: 0,
      dueDate: '25/12/2026',
      status: 'unpaid',
    });

    toast.success(
      t('billing.toastCreated', { code, amount: formatVnd(liveCalc.total) }),
    );
    setStudentName('');
    setSelectedResidentId('manual');
    setCreateOpen(false);
  };

  const handleOpenDetail = (inv: DormInvoice) => {
    setSelectedId(inv.id);
    const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
    setPartialAmountInput(remaining > 0 ? String(remaining) : '');
  };

  const handleRecordPartialSubmit = () => {
    if (!selected) return;
    const remaining = Math.max(0, selected.totalAmount - selected.paidAmount);
    const amount = Number(partialAmountInput);

    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      toast.error(t('billing.errorPaymentRange', { max: formatVnd(remaining) }));
      return;
    }

    if (onRecordPayment) {
      onRecordPayment(selected.id, amount);
    } else if (amount >= remaining) {
      onMarkPaid(selected.id);
    }

    toast.success(
      t('billing.toastPaymentRecorded', {
        amount: formatVnd(amount),
        code: selected.invoiceCode,
      }),
    );

    if (amount >= remaining) {
      setSelectedId(null);
    } else {
      setPartialAmountInput(String(remaining - amount));
    }
  };

  const handleMarkPaidFull = () => {
    if (!selected) return;
    onMarkPaid(selected.id);
    toast.success(t('billing.toastPaidFull', { code: selected.invoiceCode }));
    setSelectedId(null);
  };

  const handleSendReminderClick = () => {
    if (!selected) return;
    onSendReminder?.(selected);
    toast.info(
      t('billing.toastReminderSent', {
        name: selected.studentName,
        code: selected.invoiceCode,
      }),
    );
  };

  const handleCopyTransferNote = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    toast.success(t('residents.toastCopied', { label: t('billing.qrContent'), value: text }));
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      {/* 3 Crisp Fintech KPI Cards */}
      <div className="kpi-grid kpi-grid--3">
        <Card className="fintech-kpi fintech-kpi--success">
          <div className="fintech-kpi__top">
            <span className="fintech-kpi__label">{t('billing.collected')}</span>
            <span className="fintech-kpi__icon fintech-kpi__icon--success">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <span className="fintech-kpi__value tabular-nums">
            {formatVnd(kpis.totalCollected)}
          </span>
          <span className="fintech-kpi__sub tabular-nums">
            {t('billing.collectionRate', { pct: kpis.collectionPct })}
          </span>
        </Card>

        <Card className="fintech-kpi fintech-kpi--warning">
          <div className="fintech-kpi__top">
            <span className="fintech-kpi__label">{t('billing.partial')}</span>
            <span className="fintech-kpi__icon fintech-kpi__icon--warning">
              <Clock size={18} />
            </span>
          </div>
          <span className="fintech-kpi__value tabular-nums">
            {formatVnd(kpis.partialPending)}
          </span>
          <span className="fintech-kpi__sub tabular-nums">
            {t('billing.partialCountSub', { count: kpis.partialCount })}
          </span>
        </Card>

        <Card className="fintech-kpi fintech-kpi--danger">
          <div className="fintech-kpi__top">
            <span className="fintech-kpi__label">{t('billing.outstandingDebt')}</span>
            <span className="fintech-kpi__icon fintech-kpi__icon--danger">
              <AlertTriangle size={18} />
            </span>
          </div>
          <span className="fintech-kpi__value tabular-nums">
            {formatVnd(kpis.totalOutstanding)}
          </span>
          <span className="fintech-kpi__sub tabular-nums">
            {t('billing.debtCountSub', { count: kpis.debtCount })}
          </span>
        </Card>
      </div>

      {/* Filter & Search Toolbar */}
      <Card className="toolbar-card">
        <div className="toolbar-actions">
          <SearchInput
            bordered
            style={{ width: 280, maxWidth: '100%' }}
            placeholder={t('billing.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <Select
            aria-label={t('billing.fieldPeriod')}
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            options={periodOptions}
          />

          <SegmentedTabs
            value={billingFilter}
            onChange={setBillingFilter}
            options={[
              { value: 'all', label: t('billing.filterAll') },
              {
                value: 'debt',
                label: `${t('billing.filterDebt')} (${kpis.debtCount})`,
              },
              { value: 'paid', label: t('billing.filterPaid') },
            ]}
          />
        </div>

        <Button icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
          {t('billing.createInvoice')}
        </Button>
      </Card>

      {/* Animated Invoices Table */}
      <Card className="ui-table-card">
        <div className="ui-table-scroll">
          <table className="ui-table ui-table--title">
            <thead>
              <tr>
                <th>{t('billing.colStudent')}</th>
                <th>{t('billing.colInvoice')}</th>
                <th>{t('billing.colUtility')}</th>
                <th>{t('billing.colAmount')}</th>
                <th>{t('billing.colStatus')}</th>
                <th style={{ textAlign: 'right' }}>{t('billing.colAction')}</th>
              </tr>
            </thead>
            <tbody ref={tbodyRef}>
              {visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 36 }}>
                    <span className="cell-sub">{t('common.empty')}</span>
                  </td>
                </tr>
              ) : (
                visibleInvoices.map((inv) => {
                  const elecDelta = Math.max(0, inv.electricNew - inv.electricOld);
                  const waterDelta = Math.max(0, inv.waterNew - inv.waterOld);
                  const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);

                  return (
                    <tr key={inv.id}>
                      <td>
                        <div className="stack-col">
                          <span className="cell-primary">{inv.studentName}</span>
                          <span className="cell-sub tabular-nums">
                            {t('billing.fieldRoom')} {inv.roomCode}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="stack-col">
                          <span className="cell-primary tabular-nums">
                            {inv.invoiceCode}
                          </span>
                          <span className="cell-sub tabular-nums">
                            {t('billing.periodPrefix')} {inv.period}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="stack-col" style={{ gap: 5 }}>
                          <div className="utility-reading-row tabular-nums">
                            <span className="cell-sub">
                              {inv.electricOld} → {inv.electricNew}
                            </span>
                            <span className="delta-pill delta-pill--elec">
                              <Zap size={11} /> +{elecDelta} kWh
                            </span>
                          </div>
                          <div className="utility-reading-row tabular-nums">
                            <span className="cell-sub">
                              {inv.waterOld} → {inv.waterNew}
                            </span>
                            <span className="delta-pill delta-pill--water">
                              <Droplets size={11} /> +{waterDelta} m³
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="stack-col">
                          <span className="cell-primary tabular-nums">
                            {formatVnd(inv.totalAmount)}
                          </span>
                          <span className="cell-sub tabular-nums">
                            {t('billing.paidPrefix')}: {formatVnd(inv.paidAmount)}
                          </span>
                          {remaining > 0 && (
                            <span className="deficit-text tabular-nums">
                              {t('billing.remainingDebt')}: {formatVnd(remaining)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <Badge tone={invoiceToneMap[inv.status]}>
                          <span
                            className={`status-dot status-dot--${invoiceToneMap[inv.status]}`}
                          />
                          {t(`invoiceStatus.${inv.status}`)}
                        </Badge>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div className="table-action-group">
                          {inv.status !== 'paid' && (
                            <Button
                              size="sm"
                              variant="outline"
                              icon={<QrCode size={14} />}
                              onClick={() => handleOpenDetail(inv)}
                            >
                              VietQR
                            </Button>
                          )}
                          <button
                            type="button"
                            className="text-link-btn"
                            onClick={() => handleOpenDetail(inv)}
                          >
                            {t('common.view')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* All-in-one Invoice Detail, Itemized Breakdown, VietQR & Partial/Full Payment Modal */}
      <Modal
        open={Boolean(selected)}
        title={selected ? `${t('billing.detailTitle')} — ${selected.invoiceCode}` : ''}
        onClose={() => setSelectedId(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedId(null)}>
              {t('common.close')}
            </Button>
            {selected && selected.status !== 'paid' && (
              <>
                <Button
                  variant="secondary"
                  icon={<BellRing size={14} />}
                  onClick={handleSendReminderClick}
                >
                  {t('billing.sendReminder')}
                </Button>
                <Button icon={<Wallet size={14} />} onClick={handleMarkPaidFull}>
                  {t('billing.recordPayment')}
                </Button>
              </>
            )}
          </>
        }
      >
        {selected && (() => {
          const elecUsage = Math.max(0, selected.electricNew - selected.electricOld);
          const waterUsage = Math.max(0, selected.waterNew - selected.waterOld);
          const elecCost = elecUsage * ELECTRIC_UNIT_PRICE;
          const waterCost = waterUsage * WATER_UNIT_PRICE;
          const remaining = Math.max(0, selected.totalAmount - selected.paidAmount);
          const transferNote = `KTX ${selected.invoiceCode}`;

          return (
            <div className="form-grid">
              {/* Itemized Breakdown */}
              <div className="invoice-breakdown">
                <div className="invoice-breakdown__row">
                  <span className="cell-sub">{t('billing.colStudent')}</span>
                  <span className="cell-primary">
                    {selected.studentName} • {t('billing.fieldRoom')} {selected.roomCode}
                  </span>
                </div>
                <div className="invoice-breakdown__row">
                  <span className="cell-sub">{t('billing.roomFee')}</span>
                  <span className="cell-primary tabular-nums">
                    {formatVnd(selected.roomFee)}
                  </span>
                </div>
                <div className="invoice-breakdown__row">
                  <span className="cell-sub">
                    {t('billing.electricUsage', {
                      old: selected.electricOld,
                      new: selected.electricNew,
                    })}{' '}
                    (+{elecUsage} kWh)
                  </span>
                  <span className="cell-primary tabular-nums">{formatVnd(elecCost)}</span>
                </div>
                <div className="invoice-breakdown__row">
                  <span className="cell-sub">
                    {t('billing.waterUsage', {
                      old: selected.waterOld,
                      new: selected.waterNew,
                    })}{' '}
                    (+{waterUsage} m³)
                  </span>
                  <span className="cell-primary tabular-nums">{formatVnd(waterCost)}</span>
                </div>
                <div className="invoice-breakdown__divider" />
                <div className="invoice-breakdown__row invoice-breakdown__row--total">
                  <span>{t('dashboard.seriesTotal')}</span>
                  <span className="tabular-nums">{formatVnd(selected.totalAmount)}</span>
                </div>
                <div className="invoice-breakdown__row">
                  <span className="cell-sub">{t('billing.paidPrefix')}</span>
                  <span className="cell-primary tabular-nums">
                    {formatVnd(selected.paidAmount)}
                  </span>
                </div>
                <div className="invoice-breakdown__row">
                  <span className="cell-sub">{t('billing.remainingDebt')}</span>
                  <span className="vietqr-meta__amount tabular-nums">
                    {formatVnd(remaining)}
                  </span>
                </div>
              </div>

              {/* Dynamic VietQR + Partial Payment input (only when unpaid/partial) */}
              {remaining > 0 && (
                <>
                  <div className="vietqr-compact">
                    <div className="vietqr-frame vietqr-frame--sm">
                      <img
                        src={buildVietQrUrl(selected)}
                        alt={`VietQR ${selected.invoiceCode}`}
                        className="vietqr-frame__img vietqr-frame__img--sm"
                      />
                    </div>
                    <div className="stack-col" style={{ gap: 8, flex: 1 }}>
                      <span className="cell-primary">{t('billing.vietQrTitle')}</span>
                      <span className="cell-sub">
                        Vietcombank • {VIETQR_ACCOUNT_NO} ({VIETQR_ACCOUNT_NAME})
                      </span>
                      <button
                        type="button"
                        className="vietqr-copy-btn"
                        onClick={() => handleCopyTransferNote(transferNote)}
                      >
                        <span className="tabular-nums">{transferNote}</span>
                        {copied ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>

                  <div className="partial-pay-row">
                    <Input
                      id="partial-pay-input"
                      type="number"
                      min={1000}
                      max={remaining}
                      step={50000}
                      label={t('billing.partialAmountLabel')}
                      value={partialAmountInput}
                      onChange={(e) => setPartialAmountInput(e.target.value)}
                    />
                    <Button
                      variant="secondary"
                      onClick={handleRecordPartialSubmit}
                      style={{ alignSelf: 'flex-end' }}
                    >
                      {t('billing.recordPartialBtn')}
                    </Button>
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Smart Create Invoice Modal with Auto-fill Old Readings & Real-time Calculator */}
      <Modal
        open={createOpen}
        title={t('billing.modalCreateTitle')}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="create-invoice-form"
              disabled={liveCalc.hasError}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="create-invoice-form" className="form-grid" onSubmit={handleCreate}>
          <Select
            id="inv-pick-resident"
            label={t('billing.quickPickResident')}
            value={selectedResidentId}
            onChange={(e) => handleSelectResidentForInvoice(e.target.value)}
            options={[
              { value: 'manual', label: t('billing.manualEntry') },
              ...residents
                .filter((r) => r.stayStatus === 'staying')
                .map((r) => ({
                  value: r.id,
                  label: `${r.name} • ${t('billing.fieldRoom')} ${r.roomCode}`,
                })),
            ]}
          />

          <div className="settings-grid-2">
            <Input
              id="inv-student"
              label={t('billing.fieldStudent')}
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              required
            />
            <Input
              id="inv-room"
              label={t('billing.fieldRoom')}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              required
            />
          </div>

          <div className="settings-grid-2">
            <Input
              id="inv-period"
              label={t('billing.fieldPeriod')}
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            />
            <Input
              id="inv-room-fee"
              type="number"
              min={0}
              step={50000}
              label={t('billing.fieldRoomFee')}
              value={roomFee}
              onChange={(e) => setRoomFee(e.target.value)}
            />
          </div>

          <div className="settings-grid-2">
            <Input
              id="inv-elec-old"
              type="number"
              min={0}
              label={t('billing.fieldElecOld')}
              value={electricOld}
              onChange={(e) => setElectricOld(e.target.value)}
            />
            <div className="stack-col">
              <Input
                id="inv-elec-new"
                type="number"
                min={0}
                label={t('billing.fieldElecNew')}
                value={electricNew}
                onChange={(e) => setElectricNew(e.target.value)}
              />
              {liveCalc.electricInvalid && (
                <span className="field-error">{t('billing.errorIndex')}</span>
              )}
            </div>
          </div>

          <div className="settings-grid-2">
            <Input
              id="inv-water-old"
              type="number"
              min={0}
              label={t('billing.fieldWaterOld')}
              value={waterOld}
              onChange={(e) => setWaterOld(e.target.value)}
            />
            <div className="stack-col">
              <Input
                id="inv-water-new"
                type="number"
                min={0}
                label={t('billing.fieldWaterNew')}
                value={waterNew}
                onChange={(e) => setWaterNew(e.target.value)}
              />
              {liveCalc.waterInvalid && (
                <span className="field-error">{t('billing.errorIndex')}</span>
              )}
            </div>
          </div>

          {/* Live Real-time Preview Box */}
          <div className="invoice-preview-box">
            <div className="invoice-breakdown__row">
              <span className="cell-sub">
                {t('billing.livePreviewBreakdown', {
                  elec: liveCalc.electricUsage,
                  water: liveCalc.waterUsage,
                })}
              </span>
              <span className="invoice-preview-box__total tabular-nums">
                {formatVnd(liveCalc.total)}
              </span>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
