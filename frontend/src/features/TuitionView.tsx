import { useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Modal,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import { initialInvoices } from '../data/mockData';
import type { FeeStatus, TuitionInvoice } from '../types/student';
import './features.css';

const invoiceToneMap: Record<FeeStatus, BadgeTone> = {
  paid: 'success',
  pending: 'warning',
  overdue: 'danger',
};

/**
 * Tuition & payments screen matching the reference left-accented KPI cards and table.
 */
export function TuitionView() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<TuitionInvoice | null>(null);

  const columns: TableColumn<TuitionInvoice>[] = [
    {
      key: 'studentName',
      header: t('tuition.colStudent'),
      render: (inv) => <span className="cell-primary">{inv.studentName}</span>,
    },
    {
      key: 'invoiceCode',
      header: t('tuition.colInvoice'),
      render: (inv) => <span className="cell-sub">{inv.invoiceCode}</span>,
    },
    {
      key: 'amount',
      header: t('tuition.colAmount'),
      render: (inv) => <span className="cell-primary tabular-nums">{inv.amount}</span>,
    },
    {
      key: 'dueDate',
      header: t('tuition.colDueDate'),
      render: (inv) => <span className="cell-sub">{inv.dueDate}</span>,
    },
    {
      key: 'status',
      header: t('tuition.colStatus'),
      render: (inv) => (
        <Badge tone={invoiceToneMap[inv.status]}>{t(`feeStatus.${inv.status}`)}</Badge>
      ),
    },
    {
      key: 'action',
      header: t('tuition.colAction'),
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
        <h2 className="section-title">{t('tuition.sectionTitle')}</h2>
        <Button icon={<Download size={15} />}>{t('tuition.downloadReport')}</Button>
      </div>

      <div className="kpi-grid kpi-grid--3">
        <Card accent="success" className="accent-kpi">
          <span className="ui-stat-card__label">{t('tuition.collected')}</span>
          <span className="ui-stat-card__value tabular-nums">125.400.000đ</span>
        </Card>
        <Card accent="warning" className="accent-kpi">
          <span className="ui-stat-card__label">{t('tuition.pendingDues')}</span>
          <span className="ui-stat-card__value tabular-nums">12.850.000đ</span>
        </Card>
        <Card accent="danger" className="accent-kpi">
          <span className="ui-stat-card__label">{t('tuition.overdue')}</span>
          <span className="ui-stat-card__value tabular-nums">4.200.000đ</span>
        </Card>
      </div>

      <DataTable
        columns={columns}
        rows={initialInvoices}
        getRowKey={(inv) => inv.id}
        headerStyle="title"
      />

      <Modal
        open={Boolean(selected)}
        title={selected ? selected.invoiceCode : ''}
        onClose={() => setSelected(null)}
        footer={
          <Button variant="outline" onClick={() => setSelected(null)}>
            {t('common.close')}
          </Button>
        }
      >
        {selected && (
          <div className="form-grid">
            <div className="stack-col">
              <span className="cell-sub">{t('tuition.colStudent')}</span>
              <span className="cell-primary">{selected.studentName}</span>
            </div>
            <div className="settings-grid-2">
              <div className="stack-col">
                <span className="cell-sub">{t('tuition.colAmount')}</span>
                <span className="cell-primary tabular-nums">{selected.amount}</span>
              </div>
              <div className="stack-col">
                <span className="cell-sub">{t('tuition.colDueDate')}</span>
                <span className="cell-primary">{selected.dueDate}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
