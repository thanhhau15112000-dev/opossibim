import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Bell, CheckCheck, Megaphone, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { USER_ROLES } from '@opossibim/shared';
import { toast } from 'sonner';
import { useAuth } from '../context/authHelpers';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  SegmentedTabs,
  Select,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import type { NoticeItem } from '../types/student';
import './features.css';

export interface NoticesViewProps {
  notices: NoticeItem[];
  onToggleRead: (id: string) => void;
  onMarkAllRead: () => void;
  onAddNotice: (title: string, body: string, tags: string[]) => void;
}

type NoticeFilter = 'all' | 'unread' | 'Khoản thu' | 'Bảo trì' | 'Nội quy KTX';

const NOTICE_CATEGORIES = ['Khoản thu', 'Bảo trì', 'Nội quy KTX', 'Quan trọng'];

export function NoticesView({
  notices,
  onToggleRead,
  onMarkAllRead,
  onAddNotice,
}: NoticesViewProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const [listRef] = useAutoAnimate<HTMLDivElement>({ duration: 220 });

  const [filter, setFilter] = useState<NoticeFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [categoryTag, setCategoryTag] = useState('Nội quy KTX');
  const [audience, setAudience] = useState('Tất cả sinh viên');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const unreadCount = notices.filter((n) => !n.read).length;

  const visibleNotices = useMemo(() => {
    return notices.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'unread') return !item.read;
      return item.tags.some((tag) => tag.toLowerCase().includes(filter.toLowerCase()));
    });
  }, [notices, filter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = t('common.errRequired');
    if (!body.trim()) errs.body = t('common.errRequired');
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});
    const tags = [categoryTag, audience];
    onAddNotice(title.trim(), body.trim(), tags);
    toast.success(
      t('notices.toastPublished', { audience: localizeLabel(audience, lang) }),
    );
    setTitle('');
    setBody('');
    setModalOpen(false);
  };

  const handleMarkAll = () => {
    onMarkAllRead();
    toast.success(t('notices.toastAllRead'));
  };

  const handleToggleItem = (item: NoticeItem) => {
    onToggleRead(item.id);
    toast.info(
      item.read ? t('notices.toastMarkedUnread') : t('notices.toastMarkedRead'),
    );
  };

  return (
    <>
      <div className="section-head section-head--flush room-toolbar">
        <SegmentedTabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `${t('rooms.all')} (${notices.length})` },
            { value: 'unread', label: `${t('notices.unread')} (${unreadCount})` },
            { value: 'Khoản thu', label: t('notices.catBilling') },
            { value: 'Bảo trì', label: t('notices.catMaintenance') },
            { value: 'Nội quy KTX', label: t('notices.catRules') },
          ]}
        />

        <div className="toolbar-actions">
          <Button
            variant="secondary"
            icon={<CheckCheck size={15} />}
            disabled={unreadCount === 0}
            onClick={handleMarkAll}
          >
            {t('notices.markAllRead')}
          </Button>
          {isAdmin && (
            <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
              {t('notices.addNotice')}
            </Button>
          )}
        </div>
      </div>

      <Card className="notice-card">
        <div ref={listRef}>
          {visibleNotices.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center' }}>
              <span className="cell-sub">{t('common.empty')}</span>
            </div>
          ) : (
            visibleNotices.map((item) => {
              const isUnread = !item.read;
              return (
                <div
                  key={item.id}
                  className={`notice-item ${isUnread ? 'notice-item--unread' : 'notice-item--read'}`}
                >
                  <span
                    className={`notice-item__icon ${isUnread ? '' : 'notice-item__icon--read'}`}
                    aria-hidden="true"
                  >
                    <Bell size={18} />
                  </span>
                  <div className="notice-item__main">
                    <div className="notice-item__top">
                      <div className="notice-item__title-wrap">
                        {isUnread && (
                          <span
                            className="notice-item__dot"
                            aria-label={t('notices.unread')}
                          />
                        )}
                        <span
                          className={`cell-primary ${isUnread ? '' : 'notice-item__title--read'}`}
                        >
                          {localizeLabel(item.title, lang)}
                        </span>
                      </div>
                      <span className="cell-sub tabular-nums">{item.date}</span>
                    </div>
                    <p className="notice-item__body">{localizeLabel(item.body, lang)}</p>
                    <div className="notice-item__footer">
                      <div className="notice-item__tags">
                        <Badge tone={isUnread ? 'info' : 'neutral'} variant="chip">
                          {isUnread ? t('notices.unread') : t('notices.read')}
                        </Badge>
                        {item.tags.map((tag) => (
                          <Badge key={tag} tone="neutral" variant="chip">
                            {localizeLabel(tag, lang)}
                          </Badge>
                        ))}
                      </div>
                      <Button
                        variant={isUnread ? 'outline' : 'ghost'}
                        size="sm"
                        onClick={() => handleToggleItem(item)}
                      >
                        {isUnread ? t('notices.markRead') : t('notices.markUnread')}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        title={t('notices.modalTitle')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="add-notice-form"
              icon={<Megaphone size={14} />}
            >
              {t('notices.submit')}
            </Button>
          </>
        }
      >
        <form id="add-notice-form" className="form-grid" noValidate onSubmit={handleAdd}>
          <div className="settings-grid-2">
            <Select
              id="notice-cat"
              label={t('notices.fieldCategory')}
              value={categoryTag}
              onChange={(e) => setCategoryTag(e.target.value)}
              options={NOTICE_CATEGORIES.map((c) => ({
                value: c,
                label: localizeLabel(c, lang),
              }))}
            />
            <Select
              id="notice-audience"
              label={t('notices.fieldAudience')}
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              options={[
                { value: 'Tất cả sinh viên', label: t('notices.audAll') },
                { value: 'Tòa A', label: localizeLabel('Tòa A', lang) },
                { value: 'Tòa B', label: localizeLabel('Tòa B', lang) },
              ]}
            />
          </div>
          <div className="stack-col">
            <Input
              id="notice-title"
              label={t('notices.fieldTitle')}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: '' }));
              }}
            />
            {formErrors.title && <span className="field-error">{formErrors.title}</span>}
          </div>
          <div className="stack-col">
            <Input
              id="notice-body"
              label={t('notices.fieldBody')}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (formErrors.body) setFormErrors((prev) => ({ ...prev, body: '' }));
              }}
            />
            {formErrors.body && <span className="field-error">{formErrors.body}</span>}
          </div>
        </form>
      </Modal>
    </>
  );
}
