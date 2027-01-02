import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isNumber } from '../engine/cards';
import type { Card } from '../engine/types';
import {
  DEFAULT_LANGUAGE,
  loadLanguage,
  saveLanguage,
  TRANSLATIONS,
  translateError,
  type Language,
  type TranslationDict,
} from './translations';

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: TranslationDict;
  formatRole: (portrait: string) => string;
  formatCardLabel: (card: Card) => string;
  translateErr: (msg: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => loadLanguage());

  useEffect(() => {
    saveLanguage(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'sk' ? 'en' : 'sk'));
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const t = TRANSLATIONS[lang];
    const formatRole = (portrait: string): string => {
      if (portrait in t.roles) {
        return t.roles[portrait as keyof typeof t.roles];
      }
      return t.roles.player;
    };
    const formatCardLabel = (card: Card): string =>
      isNumber(card)
        ? `${t.colors[card.color]} ${card.value}`
        : t.specials[card.kind].name;
    const translateErr = (msg: string): string => translateError(msg, lang);

    return { lang, setLang, toggleLang, t, formatRole, formatCardLabel, translateErr };
  }, [lang, setLang, toggleLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    const t = TRANSLATIONS[DEFAULT_LANGUAGE];
    return {
      lang: DEFAULT_LANGUAGE,
      setLang: () => {},
      toggleLang: () => {},
      t,
      formatRole: (p) => t.roles[(p in t.roles ? p : 'player') as keyof typeof t.roles],
      formatCardLabel: (c) =>
        isNumber(c) ? `${t.colors[c.color]} ${c.value}` : t.specials[c.kind].name,
      translateErr: (m) => m,
    };
  }
  return ctx;
}

export const LanguageToggle: React.FC<{ compact?: boolean; className?: string }> = ({
  compact = false,
  className = '',
}) => {
  const { lang, setLang, t } = useLanguage();
  return (
    <div
      className={`lang-toggle ${compact ? 'lang-toggle-compact' : ''} ${className}`}
      role="group"
      aria-label={t.lang.label}
      title={t.lang.switchTitle}
    >
      <button
        type="button"
        className={`lang-toggle-btn ${lang === 'sk' ? 'is-active' : ''}`}
        onClick={() => setLang('sk')}
        aria-pressed={lang === 'sk'}
      >
        {t.lang.sk}
      </button>
      <button
        type="button"
        className={`lang-toggle-btn ${lang === 'en' ? 'is-active' : ''}`}
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
      >
        {t.lang.en}
      </button>
    </div>
  );
};
