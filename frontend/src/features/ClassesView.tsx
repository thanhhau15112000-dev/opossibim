import { useState } from 'react';
import { Plus, User, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, SegmentedTabs, type BadgeTone } from '../components/ui';
import { initialClasses } from '../data/mockData';
import type { ClassFilter, ClassGroup } from '../types/student';
import './features.css';

const classStatusTone: Record<ClassGroup['status'], BadgeTone> = {
  open: 'success',
  full: 'info',
  paused: 'warning',
};

/**
 * Class groups grid matching the reference Rooms & Beds card layout.
 */
export function ClassesView() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<ClassFilter>('all');

  const visibleClasses = initialClasses.filter(
    (c) => filter === 'all' || c.status === filter,
  );

  return (
    <>
      <div className="section-head section-head--flush">
        <SegmentedTabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('classes.all') },
            { value: 'open', label: t('classes.open') },
            { value: 'full', label: t('classes.full') },
            { value: 'paused', label: t('classes.paused') },
          ]}
        />

        <Button icon={<Plus size={15} />}>{t('classes.addClass')}</Button>
      </div>

      <div className="classes-grid">
        {visibleClasses.map((cls) => (
          <Card key={cls.id} className="class-card">
            <div className="class-card__head">
              <div className="stack-col">
                <span className="section-title">{cls.code}</span>
                <span className="class-card__program">{cls.program}</span>
              </div>
              <Badge tone={classStatusTone[cls.status]} variant="chip">
                {t(`classStatus.${cls.status}`)}
              </Badge>
            </div>

            <div className="class-card__slots">
              {cls.status === 'paused' ? (
                <span className="class-slot class-slot--paused" aria-label={t('classes.paused')}>
                  <Wrench size={16} />
                </span>
              ) : (
                Array.from({ length: cls.capacity }).map((_, idx) => {
                  const filled = idx < cls.enrolled;
                  return (
                    <span
                      key={idx}
                      className={`class-slot ${filled ? 'class-slot--filled' : ''}`}
                    >
                      <User size={16} />
                    </span>
                  );
                })
              )}
            </div>

            <div className="class-reps">
              <span className="class-reps__title">{t('classes.representatives')}</span>
              {cls.representatives.length === 0 ? (
                <span className="cell-sub">{t('classes.noRepresentatives')}</span>
              ) : (
                cls.representatives.map((rep) => (
                  <div key={rep} className="class-reps__row">
                    <Avatar name={rep} size="sm" />
                    <span>{rep}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
