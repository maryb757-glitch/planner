import { get } from './store';
export type Meal = { name: string; url: string };
export type Slot = 'l' | 's';
export const mealOn = (date: string, slot: Slot) => get<Meal | null>('meals', date + '-' + slot, null);
/** returns the recipe address found in a pasted text, '' if none was given, null if it is not from Cookidoo */
export function cookidooLink(raw: string): string | null {
  const text = raw.trim();
  if (!text) return '';
  const url = text.match(/https:\/\/[^\s]+/)?.[0] ?? '';
  return /^https:\/\/(www\.)?cookidoo\.(fr|be|ch|international|thermomix\.com)([/?#]|$)/i.test(url) ? url : null;
}
