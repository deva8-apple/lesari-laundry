import { useEffect } from 'react'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import id from './locales/id.json'
import { supabase } from './lib/supabase'

export type AppLanguage = 'id' | 'en'

const PREFIX = 'lesari.language.v1.'
let scope = 'guest'
let defaultLanguage: AppLanguage = browserLanguage()

function browserLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') return 'id'

  return navigator.language.toLowerCase().startsWith('id')
    ? 'id'
    : 'en'
}

function readPreference(key: string): AppLanguage | null {
  try {
    const value = localStorage.getItem(PREFIX + key)
    return value === 'id' || value === 'en' ? value : null
  } catch {
    return null
  }
}

function writePreference(key: string, value: AppLanguage) {
  try {
    localStorage.setItem(PREFIX + key, value)
  } catch {
    // Language switching still works without local storage.
  }
}

function setDocumentLanguage(language: string) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang =
      language === 'id' ? 'id' : 'en'
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    id: { translation: id },
  },
  lng: readPreference(scope) ?? defaultLanguage,
  supportedLngs: ['id', 'en'],
  fallbackLng: 'en',
  keySeparator: false,
  interpolation: {
    escapeValue: false,
  },
  initAsync: false,
  react: {
    useSuspense: false,
  },
})

setDocumentLanguage(i18n.language)

i18n.on('languageChanged', setDocumentLanguage)

export function setAppLanguage(language: AppLanguage) {
  writePreference(scope, language)
  return i18n.changeLanguage(language)
}

function activateAccount(
  userId: string | null,
  role?: string | null
) {
  const nextScope = userId ? 'user.' + userId : 'guest'

  const nextDefault: AppLanguage =
    role === 'ADMIN'
      ? 'id'
      : role === 'OWNER'
        ? 'en'
        : browserLanguage()

  if (
    scope === nextScope &&
    defaultLanguage === nextDefault
  ) return

  scope = nextScope
  defaultLanguage = nextDefault

  void i18n.changeLanguage(
    readPreference(scope) ?? defaultLanguage
  )
}

export function useStaffLanguage(role?: string | null) {
  useEffect(() => {
    if (!role) {
      activateAccount(null)
      return
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        activateAccount(
          session?.user.id ?? null,
          session?.user ? role : null
        )
      }
    )

    return () => subscription.unsubscribe()
  }, [role])
}

export default i18n