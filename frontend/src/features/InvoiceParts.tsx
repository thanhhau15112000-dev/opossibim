import {
  Banknote, CheckCircle2, CircleAlert, CircleSlash, FileText, Hand, Landmark, QrCode, Scale, X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatDateTime, formatMoney } from '../lib/format';
import type { InvoiceItemDto, PaymentEventDto, PaymentEventType } from '../types/dorm';

/** Room, electricity and water per stay, with the days used to share the room's cost. */
export function InvoiceLines({ items, total }: { items: InvoiceItemDto[]; total: number }) {
  const { t } = useTranslation();
  return (
    <dl className="inv-lines">
      {items.map((item, index) => (
        <div key={index} className="inv-lines__row">
          <dt>
            <span className="inv-lines__kind">{t(`invoice.kind.${item.kind}`)}</span>
            <span className="inv-lines__sub tabular-nums">
              {item.kind === 'ROOM' && t('invoice.roomLine', {
                room: item.roomCode, days: item.residentDays, total: item.totalResidentDays,
              })}
              {(item.kind === 'ELECTRICITY' || item.kind === 'WATER') && t('invoice.utilityLine', {
                room: item.roomCode, old: item.readingOld, new: item.readingNew,
                unit: item.kind === 'ELECTRICITY' ? 'kWh' : 'm³', days: item.residentDays, total: item.totalResidentDays,
              })}
              {item.kind === 'DAMAGE' && item.note}
            </span>
          </dt>
          <dd className="tabular-nums">{formatMoney(item.amount)}</dd>
        </div>
      ))}
      <div className="inv-lines__row inv-lines__row--total">
        <dt>{t('invoice.total')}</dt>
        <dd className="tabular-nums">{formatMoney(total)}</dd>
      </div>
    </dl>
  );
}

const EVENT_ICON: Record<PaymentEventType, ReactNode> = {
  ISSUED: <FileText size={14} />,
  QR_OPENED: <QrCode size={14} />,
  QR_CLOSED: <X size={14} />,
  TRANSFER_CLAIMED: <Hand size={14} />,
  BANK_RECEIVED: <Landmark size={14} />,
  BANK_MATCHED: <CheckCircle2 size={14} />,
  BANK_REVIEW: <CircleAlert size={14} />,
  MANUAL_MATCHED: <Scale size={14} />,
  REVIEW_CLOSED: <CircleSlash size={14} />,
  CASH_RECORDED: <Banknote size={14} />,
};

const EVENT_TONE: Partial<Record<PaymentEventType, string>> = {
  BANK_MATCHED: 'success', MANUAL_MATCHED: 'success', CASH_RECORDED: 'success', BANK_REVIEW: 'warning',
};

/** The payment trace, oldest first: who did what and when. */
export function PaymentTimeline({ events }: { events: PaymentEventDto[] }) {
  const { t } = useTranslation();
  if (!events.length) return null;
  return (
    <ol className="pay-trace">
      {events.map((event) => (
        <li key={event.id} className={`pay-trace__item pay-trace__item--${EVENT_TONE[event.type] ?? 'neutral'}`}>
          <span className="pay-trace__dot" aria-hidden="true">{EVENT_ICON[event.type]}</span>
          <div className="pay-trace__body">
            <span className="pay-trace__title">
              {t(`paymentEvent.${event.type}`, {
                amount: event.transactionAmount ? formatMoney(event.transactionAmount) : '',
                code: event.invoiceCode ?? '',
              })}
            </span>
            <span className="pay-trace__meta tabular-nums">
              {formatDateTime(event.createdAt)}
              {event.actorName && ` · ${event.actorName}`}
            </span>
            {event.note && event.note !== 'NO_MATCH' && <span className="pay-trace__note">{event.note}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Unpaid: due date, in red once passed. Paid: how and when. */
export function InvoiceStateText({ status, dueDate, paidVia, paidAt, today }: {
  status: 'UNPAID' | 'PAID'; dueDate: string; paidVia: string | null; paidAt: string | null; today: string;
}) {
  const { t } = useTranslation();
  if (status === 'PAID') {
    return <span className="cell-sub">{t('invoice.paidOn', { method: t(`paymentMethod.${paidVia ?? 'BANK'}`), date: formatDate(paidAt) })}</span>;
  }
  const late = Math.round((Date.parse(today) - Date.parse(dueDate)) / 86_400_000);
  return (
    <span className={late > 0 ? 'cell-sub inv-late' : 'cell-sub'}>
      {late > 0 ? t('invoice.overdueDays', { count: late }) : t('invoice.dueOn', { date: formatDate(dueDate) })}
    </span>
  );
}
