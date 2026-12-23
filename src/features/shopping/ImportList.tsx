import { useState } from 'react'
import { ImportRecipeSheet } from '@/features/recipes/ImportRecipeSheet'
import { useAddIngredientsToShopping } from '@/features/recipes/useAddIngredientsToShopping'
import type { RecipeIngredient } from '@/features/recipes/api'
import { useLanguage } from '@/features/household/useLanguage'
import { useToast } from '@/shared/alerts/ToastContext'
import { Button } from '@/shared/ui/Button'
import { ImportListPreview } from './ImportListPreview'

/** "Import a list" on the shopping screen: the recipe import sheet in
 * ingredients mode, then a preview before anything is written. */
export function ImportList({ householdId }: { householdId: string }) {
  const { t } = useLanguage()
  const { notify } = useToast()
  const addIngredients = useAddIngredientsToShopping(householdId)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [items, setItems] = useState<RecipeIngredient[] | null>(null)

  function onAdd() {
    if (!items) return
    addIngredients.mutate(items, {
      onSuccess: (addedCount) => {
        notify(t(addedCount > 0 ? 'addedMissingToShoppingList' : 'missingAlreadyTracked'), 'success')
        setItems(null)
      },
      onError: () => notify(t('actionFailed'), 'error'),
    })
  }

  return (
    <>
      <Button variant="surface" onClick={() => setSheetOpen(true)} className="w-full py-2 text-sm">
        {t('importList')}
      </Button>

      {sheetOpen && (
        <ImportRecipeSheet
          householdId={householdId}
          mode="ingredients"
          onClose={() => setSheetOpen(false)}
          onParsed={(parsed) => {
            setSheetOpen(false)
            setItems(parsed.ingredients)
          }}
        />
      )}

      {items && (
        <ImportListPreview items={items} busy={addIngredients.isPending} onAdd={onAdd} onClose={() => setItems(null)} />
      )}
    </>
  )
}
