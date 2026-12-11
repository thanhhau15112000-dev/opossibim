import { Menu, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Theme } from '../../hooks/useTheme';
import { Button, SearchInput } from '../ui';
import './layout.css';

export interface TopHeaderProps {
  title: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  theme: Theme;
  onToggleTheme: () => void;
  onToggleMobileMenu?: () => void;
}

/**
 * Sticky 64px top header bar with H1 title, search, language switcher, and theme toggle.
 */
export function TopHeader({
  title,
  searchValue,
  onSearchChange,
  theme,
  onToggleTheme,
  onToggleMobileMenu,
}: TopHeaderProps) {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language === 'en' ? 'en' : 'vi';
  const themeLabel = theme === 'light' ? t('header.switchToDark') : t('header.switchToLight');

  return (
    <header className="app-header">
      <div className="app-header__left">
        {onToggleMobileMenu && (
          <Button
            variant="outline"
            size="sm"
            className="app-mobile-toggle"
            onClick={onToggleMobileMenu}
            aria-label={t('header.openMenu')}
          >
            <Menu size={16} />
          </Button>
        )}
        <h1 className="app-header__title">{title}</h1>
      </div>

      <div className="app-header__right">
        <SearchInput
          className="app-header__search"
          placeholder={t('common.searchPlaceholder')}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <div className="app-lang-switch" role="group" aria-label={t('header.languageLabel')}>
          <button
            type="button"
            className={`app-lang-switch__btn ${currentLang === 'vi' ? 'app-lang-switch__btn--active' : ''}`}
            onClick={() => void i18n.changeLanguage('vi')}
          >
            VI
          </button>
          <button
            type="button"
            className={`app-lang-switch__btn ${currentLang === 'en' ? 'app-lang-switch__btn--active' : ''}`}
            onClick={() => void i18n.changeLanguage('en')}
          >
            EN
          </button>
        </div>

        <button
          type="button"
          className="app-icon-btn"
          onClick={onToggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </div>
    </header>
  );
}
