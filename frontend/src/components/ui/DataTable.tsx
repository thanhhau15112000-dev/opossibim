import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Card } from './Card';
import './ui.css';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right';
}

export interface DataTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  summaryText?: string;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  emptyText?: string;
}

/**
 * Generic SaaS data table with optional pagination footer.
 * On narrow screens each row becomes a card: every cell shows its column header as a label,
 * and right-aligned (action) cells span the card, so nothing is pushed off screen.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  summaryText,
  page = 1,
  totalPages = 1,
  onPageChange,
  emptyText,
}: DataTableProps<T>) {
  const { t } = useTranslation();
  const resolvedEmpty = emptyText ?? t('common.empty');

  return (
    <Card className="ui-table-card">
      <div className="ui-table-scroll">
        <table className="ui-table ui-table--title">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.align === 'right' ? { textAlign: 'right' } : undefined}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '32px 20px' }}
                >
                  {resolvedEmpty}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={getRowKey(row)}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      data-label={col.header}
                      className={col.align === 'right' ? 'ui-table__cell--end' : undefined}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(summaryText || onPageChange) && (
        <div className="ui-table__footer">
          <span className="ui-table__summary">{summaryText ?? ''}</span>
          {onPageChange && (
            <div className="ui-table__pagination">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                {t('common.previous')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                {t('common.next')}
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
