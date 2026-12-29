import { useLocale } from '../../i18n'
import { seasonNames } from '../../config/catalog'
import { currentSeason } from '../../utils/catalog'

export function SeasonPicker({ year, quarter, onChange }: {
  year: number; quarter: number; onChange: (year: number, quarter: number) => void
}) {
  const { t } = useLocale()
  const maxYear = currentSeason().year + 3
  return (
    <div className="season-picker">
      <label>{t('universe.season')}
        <select value={quarter} onChange={event => onChange(year, Number(event.target.value))}>
          {seasonNames.map((name, index) => <option value={index} key={name}>{t('universe.' + name)}</option>)}
        </select>
      </label>
      <label>{t('universe.year')}
        <select value={year} onChange={event => onChange(Number(event.target.value), quarter)}>
          {Array.from({ length: maxYear - 1959 }, (_, index) => maxYear - index).map(value => <option value={value} key={value}>{value}</option>)}
        </select>
      </label>
    </div>
  )
}
