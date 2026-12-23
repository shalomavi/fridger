import { useMutation } from '@tanstack/react-query'
import { parseRecipeFromText, parseRecipeFromImage, parseRecipeFromUrl, type ImportMode } from './api'
import type { Language } from '@/shared/i18n'

/** Wraps the parse-recipe call for pasted text. */
export function useParseRecipeFromText(householdId: string) {
  return useMutation({
    mutationFn: ({ lang, text, mode }: { lang: Language; text: string; mode: ImportMode }) => parseRecipeFromText(householdId, lang, text, mode),
  })
}

export function useParseRecipeFromImage(householdId: string) {
  return useMutation({
    mutationFn: ({ lang, imageBase64, mode }: { lang: Language; imageBase64: string; mode: ImportMode }) =>
      parseRecipeFromImage(householdId, lang, imageBase64, mode),
  })
}

export function useParseRecipeFromUrl(householdId: string) {
  return useMutation({
    mutationFn: ({ lang, url, mode }: { lang: Language; url: string; mode: ImportMode }) => parseRecipeFromUrl(householdId, lang, url, mode),
  })
}
