import type { InputHTMLAttributes, Ref, SelectHTMLAttributes } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './ui.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Input({ label, id, className = '', ...props }: InputProps) {
  return (
    <div className="ui-field">
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          {label}
        </label>
      )}
      <input id={id} className={`ui-input ${className}`.trim()} {...props} />
    </div>
  );
}

export interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  bordered?: boolean;
  shortcut?: string;
  inputRef?: Ref<HTMLInputElement>;
}

export function SearchInput({
  bordered = false,
  shortcut,
  inputRef,
  className = '',
  placeholder,
  ...props
}: SearchInputProps) {
  const { t } = useTranslation();

  return (
    <div
      className={`ui-search ${bordered ? 'ui-search--bordered' : ''} ${shortcut ? 'ui-search--with-shortcut' : ''} ${className}`.trim()}
    >
      <span className="ui-search__icon" aria-hidden="true">
        <Search size={16} />
      </span>
      <input
        ref={inputRef}
        type="search"
        className="ui-search__input"
        placeholder={placeholder ?? t('common.searchPlaceholder')}
        {...props}
      />
      {shortcut && <kbd className="ui-search__kbd">{shortcut}</kbd>}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
}

export function Select({ label, id, options, className = '', ...props }: SelectProps) {
  return (
    <div className="ui-field">
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          {label}
        </label>
      )}
      <select id={id} className={`ui-select ${className}`.trim()} {...props}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
