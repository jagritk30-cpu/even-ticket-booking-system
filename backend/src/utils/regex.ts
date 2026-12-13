/**
 * Escapes special regular-expression characters so user search text matches literally.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
