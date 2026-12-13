import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import { ELECTRIC_UNIT_PRICE, WATER_UNIT_PRICE } from '../data/mockData';
import type { DormInvoice, InvoiceStatus } from '../types/student';
import './features.css';

export interface TuitionViewProps {
  invoices: DormInvoice[];
  onCreateInvoice: (invoice: Omit<DormInvoice, 'id'>) => void;
  onMarkPaid: (id: string) => void;
}

const invoiceToneMap: Record<InvoiceStatus, BadgeTone> = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export function TuitionView({
  invoices,
  onCreateInvoice,
  onMarkPaid,
}: TuitionViewProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<DormInvoice | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [studentName, setStudentName] = useState('');
  const [roomCode, setRoomCode] = useState('A-102');
  const [period, setPeriod] = useState('12/2026');
  const [roomFee, setRoomFee] = useState('800000');
  const [electricOld, setElectricOld] = useState('100');
  const [electricNew, setElectricNew] = useState('125');
  const [waterOld, setWaterOld] = useState('20');
  const [waterNew, setWaterNew] = useState('24');
  const [indexError, setIndexError] = useState<string | null>(null);

  const totalCollected = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const partialPending = invoices
    .filter((i) => i.status === 'partial')
    .reduce((sum, i) => sum + (i.totalAmount - i.paidAmount), 0);
  const totalOutstanding = invoices.reduce(
    (sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount),
    0,
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const eOld = Number(electricOld);
    const eNew = Number(electricNew);
    const wOld = Number(waterOld);
    const wNew = Number(waterNew);
    const rFee = Math.max(0, Number(roomFee) || 0);

    if (eNew < eOld || wNew < wOld) {
      setIndexError(t('billing.errorIndex'));
      return;
    }

    const totalAmount =
      rFee + (eNew - eOld) * ELECTRIC_UNIT_PRICE + (wNew - wOld) * WATER_UNIT_PRICE;

    onCreateInvoice({
      invoiceCode: `KTX-${period.replace('/', '')}-${String(invoices.length + 1).padStart(3, '0')}`,
      period,
      studentName: studentName.trim() || 'Sinh viên nội trú',
      roomCode: roomCode.trim(),
      roomFee: rFee,
      electricOld: eOld,
      electricNew: eNew,
      waterOld: wOld,
      waterNew: wNew,
      totalAmount,
      paidAmount: 0,
      dueDate: '25/12/2026',
      status: 'unpaid',
    });

    setIndexError(null);
    setStudentName('');
    setCreateOpen(false);
  };

  const columns: TableColumn<DormInvoice>[] = [
    {
      key: 'student',
      header: t('billing.colStudent'),
      render: (inv) => (
        <div className="stack-col">
          <span className="cell-primary">{inv.studentName}</span>
          <span className="cell-sub">Phòng {inv.roomCode}</span>
        </div>
      ),
    },
    {
      key: 'invoice',
      header: t('billing.colInvoice'),
      render: (inv) => (
        <div className="stack-col">
          <span className="cell-primary">{inv.invoiceCode}</span>
          <span className="cell-sub">Kỳ {inv.period}</span>
        </div>
      ),
    },
    {
      key: 'utility',
      header: t('billing.colUtility'),
      render: (inv) => (
        <div className="stack-col">
          <span className="cell-sub tabular-nums">
            Điện: {inv.electricOld} → {inv.electricNew} kWh
          </span>
          <span className="cell-sub tabular-nums">
            Nước: {inv.waterOld} → {inv.waterNew} m³
          </span>
        </div>
      ),
    },
    {
      key: 'amount',
      header: t('billing.colAmount'),
      render: (inv) => (
        <div className="stack-col">
          <span className="cell-primary tabular-nums">{formatVnd(inv.totalAmount)}</span>
          <span className="cell-sub tabular-nums">
            Đã đóng: {formatVnd(inv.paidAmount)}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('billing.colStatus'),
      render: (inv) => (
        <Badge tone={invoiceToneMap[inv.status]}>
          {t(`invoiceStatus.${inv.status}`)}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: t('billing.colAction'),
      align: 'right',
      render: (inv) => (
        <button
          type="button"
          className="text-link-btn"
          onClick={() => setSelected(inv)}
        >
          {t('common.view')}
        </button>
      ),
    },
  ];

  return (
    <>
      <div className="section-head section-head--flush">
        <h2 className="section-title">{t('billing.sectionTitle')}</h2>
        <Button icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
          {t('billing.createInvoice')}
        </Button>
      </div>

      <div className="kpi-grid kpi-grid--3">
        <Card accent="success" className="accent-kpi">
          <span className="ui-stat-card__label">{t('billing.collected')}</span>
          <span className="ui-stat-card__value tabular-nums">
            {formatVnd(totalCollected)}
          </span>
        </Card>
        <Card accent="warning" className="accent-kpi">
          <span className="ui-stat-card__label">{t('billing.partial')}</span>
          <span className="ui-stat-card__value tabular-nums">
            {formatVnd(partialPending)}
          </span>
        </Card>
        <Card accent="danger" className="accent-kpi">
          <span className="ui-stat-card__label">{t('billing.outstandingDebt')}</span>
          <span className="ui-stat-card__value tabular-nums">
            {formatVnd(totalOutstanding)}
          </span>
        </Card>
      </div>

      <DataTable
        columns={columns}
        rows={invoices}
        getRowKey={(inv) => inv.id}
        headerStyle="title"
      />

      <Modal
        open={Boolean(selected)}
        title={selected ? `${t('billing.detailTitle')} — ${selected.invoiceCode}` : ''}
        onClose={() => setSelected(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>
              {t('common.close')}
            </Button>
            {selected && selected.status !== 'paid' && (
              <Button
                onClick={() => {
                  onMarkPaid(selected.id);
                  setSelected(null);
                }}
              >
                {t('billing.recordPayment')}
              </Button>
            )}
          </>
        }
      >
        {selected && (
          <div className="form-grid">
            <div className="settings-grid-2">
              <div className="stack-col">
                <span className="cell-sub">{t('billing.colStudent')}</span>
                <span className="cell-primary">
                  {selected.studentName} (Phòng {selected.roomCode})
                </span>
              </div>
              <div className="stack-col">
                <span className="cell-sub">{t('billing.roomFee')}</span>
                <span className="cell-primary tabular-nums">
                  {formatVnd(selected.roomFee)}
                </span>
              </div>
            </div>
            <div className="settings-grid-2">
              <div className="stack-col">
                <span className="cell-sub">
                  {t('billing.electricUsage', {
                    old: selected.electricOld,
                    new: selected.electricNew,
                  })}
                </span>
                <span className="cell-primary tabular-nums">
                  {formatVnd(
                    (selected.electricNew - selected.electricOld) * ELECTRIC_UNIT_PRICE,
                  )}
                </span>
              </div>
              <div className="stack-col">
                <span className="cell-sub">
                  {t('billing.waterUsage', {
                    old: selected.waterOld,
                    new: selected.waterNew,
                  })}
                </span>
                <span className="cell-primary tabular-nums">
                  {formatVnd((selected.waterNew - selected.waterOld) * WATER_UNIT_PRICE)}
                </span>
              </div>
            </div>
            <div className="settings-grid-2">
              <div className="stack-col">
                <span className="cell-sub">{t('billing.colAmount')}</span>
                <span className="cell-primary tabular-nums">
                  {formatVnd(selected.totalAmount)}
                </span>
              </div>
              <div className="stack-col">
                <span className="cell-sub">{t('billing.remainingDebt')}</span>
                <span className="cell-primary tabular-nums">
                  {formatVnd(Math.max(0, selected.totalAmount - selected.paidAmount))}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={createOpen}
        title={t('billing.modalCreateTitle')}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="create-invoice-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="create-invoice-form" className="form-grid" onSubmit={handleCreate}>
          {indexError && (
            <Badge tone="danger">{indexError}</Badge>
          )}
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
            <Input
              id="inv-elec-new"
              type="number"
              min={0}
              label={t('billing.fieldElecNew')}
              value={electricNew}
              onChange={(e) => setElectricNew(e.target.value)}
            />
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
            <Input
              id="inv-water-new"
              type="number"
              min={0}
              label={t('billing.fieldWaterNew')}
              value={waterNew}
              onChange={(e) => setWaterNew(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
