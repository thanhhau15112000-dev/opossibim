import { useState } from 'react';
import { Bell, CheckCheck, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Input, Modal } from '../components/ui';
import type { NoticeItem } from '../types/student';
import './features.css';

export interface NoticesViewProps {
  notices: NoticeItem[];
  onToggleRead: (id: string) => void;
  onMarkAllRead: () => void;
  onAddNotice: (title: string, body: string, defaultTag: string) => void;
}

/**
 * Notice board feed with unread badge synchronization and mark-as-read/unread controls.
 */
export function NoticesView({
  notices,
  onToggleRead,
  onMarkAllRead,
  onAddNotice,
}: NoticesViewProps) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const unreadCount = notices.filter((n) => !n.read).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onAddNotice(title.trim(), body.trim(), t('notices.defaultTag'));
    setTitle('');
    setBody('');
    setModalOpen(false);
  };

  return (
    <>
      <div className="section-head section-head--flush">
        <h2 className="section-title">{t('notices.sectionTitle')}</h2>
        <div className="toolbar-actions">
          <Button
            variant="secondary"
            icon={<CheckCheck size={15} />}
            disabled={unreadCount === 0}
            onClick={onMarkAllRead}
          >
            {t('notices.markAllRead')}
          </Button>
          <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
            {t('notices.addNotice')}
          </Button>
        </div>
      </div>

      <Card className="notice-card">
        {notices.map((item) => {
          const isUnread = !item.read;
          return (
            <div
              key={item.id}
              className={`notice-item ${isUnread ? 'notice-item--unread' : ''}`}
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
                    <span className={`cell-primary ${isUnread ? '' : 'notice-item__title--read'}`}>
                      {item.title}
                    </span>
                  </div>
                  <span className="cell-sub">{item.date}</span>
                </div>
                <p className="notice-item__body">{item.body}</p>
                <div className="notice-item__footer">
                  <div className="notice-item__tags">
                    <Badge tone={isUnread ? 'info' : 'neutral'} variant="chip">
                      {isUnread ? t('notices.unread') : t('notices.read')}
                    </Badge>
                    {item.tags.map((tag) => (
                      <Badge key={tag} tone="neutral" variant="chip">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <Button
                    variant={isUnread ? 'outline' : 'ghost'}
                    size="sm"
                    onClick={() => onToggleRead(item.id)}
                  >
                    {isUnread ? t('notices.markRead') : t('notices.markUnread')}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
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
            <Button type="submit" form="add-notice-form">
              {t('notices.submit')}
            </Button>
          </>
        }
      >
        <form id="add-notice-form" className="form-grid" onSubmit={handleAdd}>
          <Input
            id="notice-title"
            label={t('notices.fieldTitle')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            id="notice-body"
            label={t('notices.fieldBody')}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        </form>
      </Modal>
    </>
  );
}
