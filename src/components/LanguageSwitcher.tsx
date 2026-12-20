import { useTranslation } from 'react-i18next'
import { setAppLanguage } from '../i18n'

type Props = { disabled?: boolean }

export default function LanguageSwitcher({ disabled = false }: Props) {
  const { t, i18n } = useTranslation()
  const language = (i18n.resolvedLanguage ?? i18n.language) === 'id' ? 'id' : 'en'
  return (
    <label style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
      fontSize: 13, color: '#334155',
    }}>
      <span>{t('language.label')}</span>
      <select
        aria-label="Bahasa / Language"
        value={language}
        disabled={disabled}
        onChange={event => {
          const next = event.currentTarget.value
          if (next === 'id' || next === 'en') void setAppLanguage(next)
        }}
        style={{
          minHeight: 44, maxWidth: '100%', padding: '8px 12px',
          background: '#FFFFFF', color: '#0F172A', border: '1px solid #CBD5E1',
          borderRadius: 9, fontFamily: 'inherit', fontSize: 14,
        }}
      >
        <option value="id">{t('language.id')}</option>
        <option value="en">{t('language.en')}</option>
      </select>
    </label>
  )
}
