import { supabase } from '@/shared/supabase'
import type { Unit } from '@/domain/units'
import type { Category } from '@/shared/categories'
import type { Language } from '@/shared/i18n'

export type RecipeIngredient = { name: string; quantity: number; unit: Unit; category: Category }
export type ImportMode = 'recipe' | 'ingredients'
export type RecipeSource = 'suggestion' | 'text' | 'image' | 'url'

// What parse-recipe returns for any import source (url lands in a later
// slice, adding its own parseRecipe... variant). isRecipe: false means the
// input genuinely wasn't a recipe — an honest result, not an error — so the
// UI can say so instead of showing a broken preview.
export type ParsedRecipe =
  | { isRecipe: true; name: string; ingredients: RecipeIngredient[]; steps: string[] }
  | { isRecipe: false }

export async function parseRecipeFromText(
  householdId: string,
  lang: Language,
  text: string,
  mode: ImportMode,
): Promise<ParsedRecipe> {
  const { data, error } = await supabase.functions.invoke('parse-recipe', {
    body: { householdId, lang, mode, input: { type: 'text', text } },
  })
  if (error) throw error
  return data
}

/** Unlike text/image import, a bad URL has a specific, honest reason to
 * surface (fetch failed, or the site needs a login — see scrape.ts) rather
 * than a generic failure toast, so this reads the Edge Function's JSON body
 * off a non-2xx response instead of just rethrowing `error`. */
export async function parseRecipeFromUrl(
  householdId: string,
  lang: Language,
  url: string,
  mode: ImportMode,
): Promise<ParsedRecipe> {
  const { data, error } = await supabase.functions.invoke('parse-recipe', {
    body: { householdId, lang, mode, input: { type: 'url', url } },
  })
  if (error) {
    const context = (error as { context?: Response }).context
    const body = await context?.json().catch(() => null)
    throw new Error(typeof body?.error === 'string' ? body.error : error.message)
  }
  return data
}

/** `imageBase64` has no `data:` prefix — see resizeImage.ts, which is what
 * produces it. */
export async function parseRecipeFromImage(
  householdId: string,
  lang: Language,
  imageBase64: string,
  mode: ImportMode,
): Promise<ParsedRecipe> {
  const { data, error } = await supabase.functions.invoke('parse-recipe', {
    body: { householdId, lang, mode, input: { type: 'image', imageBase64, mimeType: 'image/jpeg' } },
  })
  if (error) throw error
  return data
}

export type Recipe = {
  id: string
  household_id: string
  name: string
  ingredients: RecipeIngredient[]
  steps: string[]
  source: RecipeSource
  source_url: string | null
  created_by: string | null
  created_at: string
}

export async function listRecipes(householdId: string): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('*')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** `id` is supplied by the caller (not left to the column default), same
 * reason as addShoppingItem: lets the optimistic row and the real row share
 * one id, so the swap doesn't change the list `key` and force a remount. */
export async function addRecipe(
  householdId: string,
  id: string,
  name: string,
  ingredients: RecipeIngredient[],
  steps: string[],
  source: RecipeSource,
  sourceUrl?: string,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { error } = await supabase.from('recipes').insert({
    id,
    household_id: householdId,
    name,
    ingredients,
    steps,
    source,
    source_url: sourceUrl ?? null,
    created_by: user?.id ?? null,
  })
  if (error) throw error
}

export async function deleteRecipe(id: string): Promise<void> {
  const { error } = await supabase.from('recipes').delete().eq('id', id)
  if (error) throw error
}
