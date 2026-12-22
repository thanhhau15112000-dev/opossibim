import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import './ui.css';

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Extra controls in the header, before the close button. */
  actions?: ReactNode;
  /** Fixed height in px for dialogs whose content loads or changes view; the body scrolls. */
  height?: number;
}

/**
 * Clean modal dialog for add/detail actions.
 */
export function Modal({ open, title, onClose, children, footer, actions, height }: ModalProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div
      className="ui-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`ui-modal${height ? ' ui-modal--stable' : ''}`}
        style={height ? { height: `min(${height}px, calc(100dvh - 32px))` } : undefined}>
        <div className="ui-modal__header">
          <h2 className="ui-modal__title">{title}</h2>
          {actions && <div className="ui-modal__actions">{actions}</div>}
          <Button variant="ghost" size="sm" onClick={onClose} aria-label={t('common.close')}>
            <X size={16} />
          </Button>
        </div>
        <div className="ui-modal__body">{children}</div>
        {footer && <div className="ui-modal__footer">{footer}</div>}
      </div>
    </div>
  );
}
