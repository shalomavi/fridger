// Every prompt string for this feature lives in this one file — see
// CLAUDE.md. Text (slice B), picture (slice C), and link (slice D) each
// build the same instructions block onto their own source-specific opener.

import { CATEGORIES, type Language, type Mode } from './schema.ts'

const LANGUAGE_NAME: Record<Language, string> = { en: 'English', he: 'Hebrew' }

const RECIPE_SYSTEM_INSTRUCTION = `You extract a structured recipe from input a household provided, so it can be
saved to their recipe box and, optionally, turned into a shopping list.
Reply only with what the input actually shows — do not invent ingredients, quantities, or steps it doesn't
mention, and do not pad a short recipe out with extra "suggested" ingredients or steps.
If the input isn't a recipe at all (e.g. it's an unrelated article, an error message, random chat/photo, or too
garbled/incomplete to make out a dish), say so honestly instead of forcing something onto it.`

const LIST_SYSTEM_INSTRUCTION = `You extract the items a household needs to buy from input they provided (a shopping
list or a recipe), so they can be added to their shopping list.
Reply only with what the input actually shows — do not invent or suggest extra items.
If the input has neither a list of items nor a recipe in it, say so honestly instead of forcing something onto it.`

export function systemInstruction(mode: Mode): string {
  return mode === 'ingredients' ? LIST_SYSTEM_INSTRUCTION : RECIPE_SYSTEM_INSTRUCTION
}

function buildItemRules(lang: Language): string {
  return `  - name: the item's name, in ${LANGUAGE_NAME[lang]}
  - quantity: a number. Convert any other unit (cups, tablespoons, teaspoons, ounces, pounds, etc.) into whichever
    of "count"/"g"/"kg"/"ml"/"l" fits best (e.g. "1 cup flour" → about 120, "g"; "2 tbsp oil" → about 30, "ml").
    For a vague or missing amount like "salt to taste" or just "milk", estimate a small reasonable quantity (e.g. 1
    "count" or 2 "g") rather than skipping the item.
  - unit: one of "count", "g", "kg", "ml", or "l" — same rule as quantity above
  - category: the single best fit from this fixed list — ${CATEGORIES.join(', ')} — for where it belongs on a
    grocery shopping list`
}

function buildListInstructions(lang: Language): string {
  return `First decide: does this contain items to buy — a shopping list, an ingredient list, or a recipe — even if
messily formatted? If not, reply with isRecipe: false, an empty string for name, and empty arrays for ingredients
and steps.

If it does, reply with isRecipe: true, steps as an empty array, and:
- name: a short title for the list, in ${LANGUAGE_NAME[lang]}
- ingredients: every item listed (for a recipe, its ingredients), each only once. For each, give:
${buildItemRules(lang)}`
}

function buildInstructions(lang: Language, mode: Mode): string {
  if (mode === 'ingredients') return buildListInstructions(lang)
  return `First decide: is this actually a recipe (a dish with ingredients and steps to make it), even if messily
formatted, translated, or missing minor details? If not, reply with isRecipe: false, an empty string for name, and
empty arrays for ingredients and steps.

If it is a recipe, reply with isRecipe: true and:
- name: the dish's name, in ${LANGUAGE_NAME[lang]} (translate if the source is in another language)
- ingredients: every ingredient the recipe lists. For each, give:
${buildItemRules(lang)}
- steps: the recipe's steps, in ${LANGUAGE_NAME[lang]}, as a short list (rewrite a wall of prose into discrete
  steps if the source isn't already a numbered list; keep the household's original amounts/timings/temperatures)`
}

function subject(mode: Mode): string {
  return mode === 'ingredients' ? 'a shopping list or a cooking recipe' : 'a cooking recipe'
}

export function buildTextPrompt(rawText: string, lang: Language, mode: Mode): string {
  return `Here is text pasted by the household, which should be ${subject(mode)}:

"""
${rawText}
"""

${buildInstructions(lang, mode)}`
}

export function buildImagePrompt(lang: Language, mode: Mode): string {
  return `Here is a picture the household took, which should show ${subject(mode)} (e.g. a cookbook page, a
handwritten note, or something shown on a screen). Read whatever text is visible in it.

${buildInstructions(lang, mode)}`
}

export function buildUrlPrompt(scrapedText: string, lang: Language, mode: Mode): string {
  return `Here is content fetched from a web page the household linked to, which should be ${subject(mode)}. It may
be raw structured recipe data (JSON) or plain text extracted from the page — either way, read through any
surrounding site clutter (navigation, ads, comments, related-recipe links) to find the actual content.

"""
${scrapedText}
"""

${buildInstructions(lang, mode)}`
}
