import i18next from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import fr from './locales/fr.json'
import en from './locales/en.json'
import libraryFr from './locales/library.fr.json'
import libraryEn from './locales/library.en.json'
import type { Language } from '../types/media'

const key = 'dejavu-language'

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'en' || saved === 'fr') return saved
  } catch {
    // The browser may block persistent storage.
  }
  for (const language of navigator.languages) {
    const code = language.split('-')[0]
    if (code === 'en' || code === 'fr') return code
  }
  return 'fr'
}

const language = initialLanguage()
document.documentElement.lang = language

i18next.on('languageChanged', (value: string) => {
  document.documentElement.lang = value
})

void i18next.use(initReactI18next).init({
  resources: { fr: { translation: { ...fr, library: libraryFr } }, en: { translation: { ...en, library: libraryEn } } },
  lng: language,
  fallbackLng: 'fr',
  supportedLngs: ['fr', 'en'],
  interpolation: { escapeValue: false },
})

export function setLanguage(value: Language) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Language changes still work for the current session.
  }
  void i18next.changeLanguage(value)
}

export function useLocale() {
  const { t, i18n } = useTranslation()
  const language: Language = i18n.resolvedLanguage === 'en' ? 'en' : 'fr'
  return { t, language }
}
