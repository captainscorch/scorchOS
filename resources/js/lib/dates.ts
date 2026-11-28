/**
 * Dates as the site prints them. In running text a date is written as it is
 * spoken: "November 4, 2026", "4. November 2026". In a list the dates stand
 * in a column of fixed-width type, so every part keeps its width from row to
 * row: "Nov 04, 2026" in English, and the numeric "04.11.2026" in German,
 * whose short month names differ in length.
 */
export const formatDate = (value: string, style: 'text' | 'list', locale: string): string => {
    const date = new Date(value);
    const german = locale === 'de';

    // A date like "2026-02-08" is read as midnight UTC. Printed in UTC as well, it
    // is the same calendar day for every visitor, also west of Greenwich.
    if (style === 'text') {
        return date.toLocaleDateString(german ? 'de-DE' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
    }

    return german
        ? date.toLocaleDateString('de-DE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' })
        : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' });
};
