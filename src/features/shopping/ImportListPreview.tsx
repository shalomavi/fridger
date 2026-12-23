import type { RecipeIngredient } from '@/features/recipes/api'
import { formatQuantity } from '@/domain/units'
import { useLanguage } from '@/features/household/useLanguage'
import { Button } from '@/shared/ui/Button'

/** What a list import found, to confirm before adding. Same overlay shell as
 * RecipeImportModal. */
export function ImportListPreview({
  items,
  busy,
  onAdd,
  onClose,
}: {
  items: RecipeIngredient[]
  busy: boolean
  onAdd: () => void
  onClose: () => void
}) {
  const { t, lang } = useLanguage()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/5 p-6 backdrop-blur-sm" onClick={onClose}>
      <div
        dir={lang === 'he' ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className={`animate-toast-in flex w-full max-w-sm flex-col gap-3 rounded-lg bg-surface/70 p-4 shadow-lg ring-1 ring-inset ring-surface-muted/60 backdrop-blur-lg ${
          lang === 'he' ? 'font-ui-he' : 'font-ui-en'
        }`}
      >
        <ul className="max-h-64 space-y-1 overflow-y-auto text-sm text-text-soft">
          {items.map((item, i) => (
            <li key={i}>
              {item.name} {formatQuantity(item.quantity, item.unit, t(`unit_${item.unit}`))}
            </li>
          ))}
        </ul>
        <Button onClick={onAdd} disabled={busy} className="w-full py-2 text-sm">
          {t('importRecipeShoppingOnly')}
        </Button>
        <button onClick={onClose} disabled={busy} className="text-sm text-text-subtle underline disabled:opacity-50">
          {t('cancel')}
        </button>
      </div>
    </div>
  )
}
