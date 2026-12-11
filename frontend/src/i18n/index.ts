import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import vi from './locales/vi.json';

const STORAGE_KEY = 'opossibim_lang';
export type SupportedLang = 'vi' | 'en';

function getInitialLanguage(): SupportedLang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'vi';
}

function syncDocumentMeta(lang: string) {
  const normalized: SupportedLang = lang === 'en' ? 'en' : 'vi';
  document.documentElement.lang = normalized;
  document.title = i18n.t('common.appTitle', { lng: normalized });
}

const initialLng = getInitialLanguage();

void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: vi },
    en: { translation: en },
  },
  lng: initialLng,
  fallbackLng: 'vi',
  interpolation: {
    escapeValue: false,
  },
});

syncDocumentMeta(initialLng);

i18n.on('languageChanged', (lang) => {
  const normalized: SupportedLang = lang === 'en' ? 'en' : 'vi';
  try {
    window.localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // Ignore storage write errors
  }
  syncDocumentMeta(normalized);
});

export default i18n;
