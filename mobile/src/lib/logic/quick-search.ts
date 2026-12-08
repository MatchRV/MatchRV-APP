import type { RvSearchFilter } from '../models/rv';

const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
]);

const US_STATE_NAMES = new Set([
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut',
  'delaware', 'florida', 'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'iowa',
  'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan',
  'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire',
  'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio',
  'oklahoma', 'oregon', 'pennsylvania', 'rhode island', 'south carolina', 'south dakota',
  'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington', 'west virginia',
  'wisconsin', 'wyoming',
]);

export function looksLikeLocation(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (/^\d{5}(?:-\d{4})?$/.test(s)) return true;
  if (/^[a-zA-Z .'-]+,\s*[a-zA-Z]{2}$/.test(s)) {
    const code = s.slice(-2).toUpperCase();
    return US_STATE_CODES.has(code);
  }
  if (s.length === 2 && US_STATE_CODES.has(s.toUpperCase())) return true;
  if (US_STATE_NAMES.has(s.toLowerCase())) return true;
  return false;
}

export interface QuickSearchPatch {
  query: string;
  location: string;
}

/**
 * Splits a single homepage search input into RV name/keyword (`query`) and/or `location`.
 * Supports:
 * - "78701", "Austin, TX", "Texas" -> location only
 * - "Airstream", "Forest River Salem" -> query only
 * - "Airstream near 78701", "Class C in Austin, TX" -> both query and location
 */
export function parseQuickSearchInput(raw: string): QuickSearchPatch {
  const trimmed = raw.trim();
  if (!trimmed) return { query: '', location: '' };

  const splitMatch = /^(.+?)\s+(?:in|near)\s+(.+)$/i.exec(trimmed);
  if (splitMatch) {
    const left = splitMatch[1].trim();
    const right = splitMatch[2].trim();
    if (looksLikeLocation(right)) {
      return { query: left, location: right };
    }
  }

  if (looksLikeLocation(trimmed)) {
    return { query: '', location: trimmed };
  }

  return { query: trimmed, location: '' };
}

export function applyQuickSearch(filter: RvSearchFilter, raw: string): RvSearchFilter {
  const patch = parseQuickSearchInput(raw);
  return {
    ...filter,
    query: patch.query,
    location: patch.location || (patch.query ? filter.location : ''),
    radiusMiles: patch.location ? (filter.radiusMiles ?? 150) : patch.query ? filter.radiusMiles : null,
  };
}
