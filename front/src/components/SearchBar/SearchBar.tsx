import { useId, useRef, type FormEvent } from 'react'
import { Search, X } from 'lucide-react'
import { useLocale } from '../../i18n'
import './SearchBar.css'

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  onSearch: (query: string) => void
  onClear?: () => void
  compact?: boolean
}

export default function SearchBar({ value, onChange, onSearch, onClear, compact = false }: SearchBarProps) {
  const { t } = useLocale()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSearch(value.trim())
  }

  return (
    <form className={'search-bar' + (compact ? ' search-compact' : '')} role="search" aria-label={t('search.label')} onSubmit={handleSubmit}>
      <label className="sr-only" htmlFor={id}>{t('search.label')}</label>
      <button className="search-submit icon-button" type="submit" aria-label={t('search.submit')}><Search size={19} /></button>
      <input id={id} ref={input} type="search" value={value} maxLength={200}
        onChange={event => onChange(event.target.value)} placeholder={t('search.placeholder')} autoComplete="off" />
      {value && <button className="icon-button" type="button" aria-label={t('search.clear')} onClick={() => {
        onChange('')
        onClear?.()
        input.current?.focus()
      }}><X size={18} /></button>}
      {!compact && <button className="button button-primary search-text-submit" type="submit">{t('search.submit')}</button>}
    </form>
  )
}
