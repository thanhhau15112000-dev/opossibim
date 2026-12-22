import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge, Button, Card, EmptyState, InkTabs, LoadingSkeleton } from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatDateTime, formatMoney, monthLabel, todayVn } from '../lib/format';
import type { InvoiceDetailDto, InvoiceDto, PaymentEventType } from '../types/dorm';
import { InvoiceLines, InvoiceStateText, PaymentTimeline } from './InvoiceParts';
import './features.css';

type Tab = 'due' | 'paid';
const POLL_MS = 5000;

/** STUDENT fees: what is owed, how to transfer it, and what has been paid. */
export function MyInvoicesView({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const { data, loading, failed, reload } = useApiData<InvoiceDto[]>('/api/invoices');
  const invoices = useMemo(() => data ?? [], [data]);
  const due = invoices.filter((i) => i.status === 'UNPAID');
  const paid = invoices.filter((i) => i.status === 'PAID');
  const [tab, setTab] = useState<Tab>('due');

  const refresh = () => {
    reload();
    onChanged();
  };

  if (loading) return <LoadingSkeleton />;
  if (failed && !data) {
    return <EmptyState title={t('apiErrors.GENERIC')} action={<Button variant="outline" onClick={reload}>{t('common.retry')}</Button>} />;
  }

  return (
    <div className="mypay">
      <InkTabs
        ariaLabel={t('myBilling.tabsLabel')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'due', label: t('myBilling.tabDue'), count: due.length },
          { value: 'paid', label: t('myBilling.tabPaid') },
        ]}
      />
      {tab === 'due' && (due.length === 0
        ? <EmptyState title={t('myBilling.noDue')} />
        : due.map((inv) => <DueInvoice key={inv.id} id={inv.id} onPaid={refresh} />))}
      {tab === 'paid' && (paid.length === 0
        ? <EmptyState title={t('myBilling.noPaid')} />
        : <ul className="mypay-history">{paid.map((inv) => <PaidRow key={inv.id} invoice={inv} />)}</ul>)}
    </div>
  );
}

async function logEvent(id: string, type: PaymentEventType) {
  await apiClient.post(`/api/invoices/${id}/events`, { type });
}

/** One unpaid invoice: lines, then the transfer details and QR on demand. Paid only when the bank confirms. */
function DueInvoice({ id, onPaid }: { id: string; onPaid: () => void }) {
  const { t } = useTranslation();
  const today = todayVn();
  const { data, reload } = useApiData<InvoiceDetailDto>(`/api/invoices/${id}`);
  const [qrOpen, setQrOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const paidSeen = useRef(false);
  const waiting = Boolean(data?.claimedAt) && data?.status === 'UNPAID';

  // After "I have transferred", check the invoice until the bank transfer is matched.
  useEffect(() => {
    if (!waiting && !qrOpen) return;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, qrOpen, reload]);

  useEffect(() => {
    if (data?.status !== 'PAID' || paidSeen.current) return;
    paidSeen.current = true;
    toast.success(t('myBilling.toastPaid', { code: data.invoiceCode }));
    onPaid();
  }, [data, onPaid, t]);

  const toggleQr = async () => {
    const next = !qrOpen;
    setQrOpen(next);
    try {
      await logEvent(id, next ? 'QR_OPENED' : 'QR_CLOSED');
    } catch {
      // The trace row is best effort; showing the QR must not depend on it.
    }
  };

  const claim = async () => {
    setBusy(true);
    try {
      await logEvent(id, 'TRANSFER_CLAIMED');
      setQrOpen(false);
      reload();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Card className="mypay-card"><LoadingSkeleton rows={3} /></Card>;

  return (
    <Card className="mypay-card">
      <header className="mypay-card__head">
        <div className="stack-col">
          <span className="mypay-card__month">{t('myBilling.monthTitle', { value: monthLabel(data.month) })}</span>
          <span className="bill-code">{data.invoiceCode}</span>
        </div>
        <div className="mypay-card__total">
          <span className="mypay-card__amount tabular-nums">{formatMoney(data.totalAmount)}</span>
          <InvoiceStateText {...data} today={today} />
        </div>
      </header>

      <InvoiceLines items={data.items} total={data.totalAmount} />

      {waiting && (
        <div className="mypay-wait" role="status">
          <span className="mypay-wait__pulse" aria-hidden="true" />
          <div className="stack-col">
            <span className="cell-primary">{t('myBilling.checking')}</span>
            <span className="cell-sub">{t('myBilling.checkingSince', { time: formatDateTime(data.claimedAt) })}</span>
          </div>
        </div>
      )}

      {/* The QR stays reachable while waiting: the claim may have been a mistake or the transfer may have failed. */}
      {data.payTo ? (
        <>
          {qrOpen && <PayPanel payTo={data.payTo} />}
          <div className="mypay-card__actions">
            <Button variant={qrOpen || waiting ? 'outline' : 'primary'} onClick={toggleQr}>
              {qrOpen ? t('myBilling.hideQr') : t(waiting ? 'myBilling.showAgain' : 'myBilling.pay')}
            </Button>
            {qrOpen && !waiting && <Button onClick={claim} disabled={busy}>{t('myBilling.claim')}</Button>}
          </div>
        </>
      ) : !waiting && (
        <p className="cell-sub">{t('myBilling.noBank')}</p>
      )}
    </Card>
  );
}

function PayPanel({ payTo }: { payTo: NonNullable<InvoiceDetailDto['payTo']> }) {
  const { t } = useTranslation();
  const qr = `https://qr.sepay.vn/img?${new URLSearchParams({
    acc: payTo.account, bank: payTo.bank, amount: String(payTo.amount), des: payTo.content,
  })}`;
  return (
    <div className="mypay-qr">
      <img className="mypay-qr__img" src={qr} alt={t('myBilling.qrAlt', { content: payTo.content })} width={220} height={220} />
      <dl className="mypay-qr__fields">
        <CopyField label={t('myBilling.bank')} value={payTo.bank} />
        <CopyField label={t('myBilling.account')} value={payTo.account} />
        <CopyField label={t('myBilling.amount')} value={String(payTo.amount)} shown={formatMoney(payTo.amount)} />
        <CopyField label={t('myBilling.content')} value={payTo.content} strong />
        <p className="mypay-qr__note">{t('myBilling.exactNote')}</p>
      </dl>
    </div>
  );
}

function CopyField({ label, value, shown, strong }: { label: string; value: string; shown?: string; strong?: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error(t('myBilling.copyFailed'));
    }
  };
  return (
    <div className="mypay-field">
      <dt>{label}</dt>
      <dd className={strong ? 'is-strong' : undefined}>
        <span className="tabular-nums">{shown ?? value}</span>
        <button type="button" className="mypay-copy" onClick={copy} aria-label={t('myBilling.copy', { label })}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </dd>
    </div>
  );
}

/** A paid invoice, opened to show its lines and how it was settled. */
function PaidRow({ invoice }: { invoice: InvoiceDto }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <li className="mypay-row">
      <button type="button" className="mypay-row__head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="stack-col">
          <span className="cell-primary">{t('myBilling.monthTitle', { value: monthLabel(invoice.month) })}</span>
          <span className="cell-sub">
            {invoice.invoiceCode} · {t(`paymentMethod.${invoice.paidVia ?? 'BANK'}`)} · {formatDate(invoice.paidAt)}
          </span>
        </span>
        <span className="stack-row">
          <span className="cell-primary tabular-nums">{formatMoney(invoice.totalAmount)}</span>
          <Badge tone="success">{t('invoice.status.PAID')}</Badge>
        </span>
      </button>
      {open && <PaidDetail id={invoice.id} />}
    </li>
  );
}

function PaidDetail({ id }: { id: string }) {
  const { data } = useApiData<InvoiceDetailDto>(`/api/invoices/${id}`);
  if (!data) return <LoadingSkeleton rows={2} />;
  return (
    <div className="mypay-row__body">
      <InvoiceLines items={data.items} total={data.totalAmount} />
      <PaymentTimeline events={data.events} />
    </div>
  );
}
