import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { store } from '../lib/storage'
import id from './id.json'
import en from './en.json'

export const LANGS = ['id', 'en'] as const
export type Lang = (typeof LANGS)[number]
export const LANG_KEY = 'pikx_lang'

function initialLang(): Lang {
  const saved = store.get(LANG_KEY)
  if (saved === 'id' || saved === 'en') return saved
  return 'en' // default language for new and first-time visitors; a saved choice (incl. Indonesian) always wins
}

i18n.use(initReactI18next).init({
  resources: { id: { translation: id }, en: { translation: en } },
  lng: initialLang(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
  store.set(LANG_KEY, lng)
})
document.documentElement.lang = i18n.language

export default i18n
