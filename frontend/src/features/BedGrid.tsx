import { ArrowDown, ArrowUp, Pencil, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { bedState, bunksOf } from './bedState';

export interface BedTile {
  id: string;
  bedCode: string;
  maintenance: number;
  studentName: string | null;
  mine?: number;
}

/**
 * A room seen from above: one block per bunk bed, upper bed on top, lower bed below.
 * With onEdit, hovering a bed shows a pencil that opens its edit form.
 */
export function BedGrid({ beds, selectedId, onSelect, onEdit }: {
  beds: BedTile[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEdit?: (bed: BedTile) => void;
}) {
  const { t } = useTranslation();

  const slot = (bed: BedTile, level: 'upper' | 'lower') => {
    const state = bedState(bed);
    const Arrow = level === 'upper' ? ArrowUp : ArrowDown;
    const who = bed.mine ? t('dorm.rooms.bedMine') : bed.studentName ?? (state === 'maintenance' ? t('dorm.rooms.bedMaintenance') : t('dorm.rooms.bedEmpty'));
    return (
      <div className={`bunk-slot bunk-slot--${state}${bed.mine ? ' bunk-slot--mine' : ''}${bed.id === selectedId ? ' bunk-slot--selected' : ''}${onEdit ? ' bunk-slot--editable' : ''}`}>
        <button
          type="button"
          role="option"
          aria-selected={bed.id === selectedId}
          aria-label={`${bed.bedCode} • ${t(`dorm.rooms.${level}`)} • ${who}`}
          className="bunk-slot__pick"
          onClick={() => onSelect(bed.id)}
        >
          <span className="bunk-slot__head">
            <Arrow size={16} strokeWidth={3} className="bunk-slot__level" aria-hidden="true" />
            <span className="bunk-slot__code tabular-nums">{bed.bedCode}</span>
          </span>
          <span className="bunk-slot__who">
            {bed.mine ? <UserRound size={14} strokeWidth={2.75} aria-hidden="true" /> : null}
            {who}
          </span>
        </button>
        {onEdit && (
          <button type="button" className="bunk-slot__edit" aria-label={t('dorm.rooms.editBed', { bed: bed.bedCode })} title={t('dorm.rooms.editBed', { bed: bed.bedCode })}
            onClick={() => onEdit(bed)}>
            <Pencil size={13} strokeWidth={2.5} />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="room-plan" role="listbox" aria-label={t('dorm.rooms.bedMap')}>
      {bunksOf(beds).map((bunk) => (
        <div key={bunk.lower.id} className="bunk-block">
          {bunk.upper && slot(bunk.upper, 'upper')}
          {slot(bunk.lower, 'lower')}
        </div>
      ))}
    </div>
  );
}
