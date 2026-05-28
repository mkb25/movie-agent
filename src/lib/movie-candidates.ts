export interface MovieCandidate {
  title: string;
  year?: string;
}

const TRAILING_YEAR_PATTERN = /(?:\(|\b)(\d{4})(?:\)|\b)\s*$/;
const TRAILING_TITLE_SEPARATOR_PATTERN = /[-\u2013\u2014:([\]\s]+$/g;

function cleanYear(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return undefined;
  }

  const year = String(value).trim();
  return /^\d{4}$/.test(year) ? year : undefined;
}

export function parseMovieCandidateText(value: string): MovieCandidate | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const yearMatch = trimmed.match(TRAILING_YEAR_PATTERN);
  const title = yearMatch
    ? trimmed.slice(0, yearMatch.index).replace(TRAILING_TITLE_SEPARATOR_PATTERN, '').trim()
    : trimmed;

  return title ? { title, year: yearMatch?.[1] } : null;
}

export function normalizeMovieCandidate(input: string | MovieCandidate): MovieCandidate | null {
  if (typeof input === 'string') {
    return parseMovieCandidateText(input);
  }

  const title = input.title.trim();
  if (!title) return null;

  return {
    title,
    year: cleanYear(input.year),
  };
}

export function movieCandidateFromUnknown(value: unknown): MovieCandidate | null {
  if (typeof value === 'string') {
    return parseMovieCandidateText(value);
  }

  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as { title?: unknown; year?: unknown };
  if (typeof candidate.title !== 'string') {
    return null;
  }

  return normalizeMovieCandidate({
    title: candidate.title,
    year: cleanYear(candidate.year),
  });
}
