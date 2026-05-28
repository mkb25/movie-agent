import dns from 'node:dns';
import type { Movie } from './tmdb-shared';
import { normalizeMovieCandidate } from './movie-candidates';
import type { MovieCandidate } from './movie-candidates';

dns.setDefaultResultOrder('ipv4first');

export type { Movie } from './tmdb-shared';
export { getPosterUrl } from './tmdb-shared';
export type { MovieCandidate } from './movie-candidates';

const TMDB_DEVELOPMENT_API_KEY = '6507e1bcf03a4cd52dbb8c82034b4dad';
const TMDB_API_KEY = process.env.TMDB_API_KEY || TMDB_DEVELOPMENT_API_KEY;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_PROXY_URL = process.env.IMAGE_PROXY_URL || '/api/proxy';
const POSTER_PLACEHOLDER = '/placeholder-poster.png';
const SEARCH_REVALIDATE_SECONDS = 86400;
const MAX_RESULTS_TO_SCORE = 10;
const MIN_TITLE_MATCH_SCORE = 0.86;
const DEFAULT_GENRE = 'Drama';

interface TmdbSearchResult {
  id: number;
  title?: string;
  original_title?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  vote_average?: number;
  genre_ids?: number[];
  popularity?: number;
}

interface TmdbSearchResponse {
  results?: TmdbSearchResult[];
}

type ScoredSearchResult = {
  result: TmdbSearchResult;
  score: number;
  titleScore: number;
};

// TMDB Genre ID to Name mapping
const GENRE_MAP: { [key: number]: string } = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

function getGenreName(genreIds?: number[]): string {
  if (!genreIds || genreIds.length === 0) return DEFAULT_GENRE;
  return GENRE_MAP[genreIds[0]] || DEFAULT_GENRE;
}

function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function editDistance(a: string, b: string): number {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  const current = Array.from({ length: b.length + 1 }, () => 0);

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost,
      );
    }

    for (let j = 0; j <= b.length; j += 1) {
      previous[j] = current[j];
    }
  }

  return previous[b.length];
}

function titleSimilarity(a: string, b: string): number {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);

  if (!left || !right) return 0;
  if (left === right) return 1;

  const maxLength = Math.max(left.length, right.length);
  const distanceScore = 1 - editDistance(left, right) / maxLength;
  const leftTokens = new Set(left.split(' '));
  const rightTokens = new Set(right.split(' '));
  const sharedTokens = [...leftTokens].filter(token => rightTokens.has(token)).length;
  const tokenScore = sharedTokens / Math.max(leftTokens.size, rightTokens.size);

  return Math.max(distanceScore, tokenScore);
}

function getYear(releaseDate?: string): string | undefined {
  return releaseDate ? releaseDate.split('-')[0] : undefined;
}

function getTitleScore(candidate: MovieCandidate, result: TmdbSearchResult): number {
  return Math.max(
    titleSimilarity(candidate.title, result.title || ''),
    titleSimilarity(candidate.title, result.original_title || ''),
  );
}

function scoreSearchResult(candidate: MovieCandidate, result: TmdbSearchResult): ScoredSearchResult {
  const titleScore = getTitleScore(candidate, result);
  const yearBonus = candidate.year && getYear(result.release_date) === candidate.year ? 0.08 : 0;
  const popularityBonus = Math.min((result.popularity || 0) / 10000, 0.02);

  return {
    result,
    titleScore,
    score: titleScore + yearBonus + popularityBonus,
  };
}

function findVerifiedResult(candidate: MovieCandidate, results: TmdbSearchResult[]): TmdbSearchResult | null {
  const scoredResults = results
    .slice(0, MAX_RESULTS_TO_SCORE)
    .map(result => scoreSearchResult(candidate, result))
    .sort((a, b) => b.score - a.score);

  const best = scoredResults[0];

  if (!best || best.titleScore < MIN_TITLE_MATCH_SCORE) {
    return null;
  }

  return best.result;
}

function buildSearchUrl(candidate: MovieCandidate): string {
  const query = encodeURIComponent(candidate.title);

  return `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${query}&include_adult=false&language=en-US&page=1`;
}

async function searchMovies(candidate: MovieCandidate): Promise<TmdbSearchResult[]> {
  const res = await fetch(buildSearchUrl(candidate), {
    headers: {
      Accept: 'application/json',
    },
    next: { revalidate: SEARCH_REVALIDATE_SECONDS },
  });

  if (!res.ok) {
    console.error(`[TMDB Search] Error response for "${candidate.title}": ${res.status}`);
    return [];
  }

  const data = (await res.json()) as TmdbSearchResponse;
  return data.results || [];
}

function getPosterPath(path?: string | null): string {
  if (!path) return POSTER_PLACEHOLDER;

  return `${IMAGE_PROXY_URL}?path=${encodeURIComponent(path)}`;
}

function getRating(voteAverage?: number): string {
  return voteAverage ? voteAverage.toFixed(1) : 'N/A';
}

function toMovie(result: TmdbSearchResult, candidate: MovieCandidate): Movie {
  const title = result.title || result.original_title || candidate.title;
  const year = getYear(result.release_date) || 'N/A';
  const rating = getRating(result.vote_average);

  console.log(`[TMDB Search] Success! Found: "${title}" (${year}) | Rating: ${rating}`);

  return {
    imdbID: `tmdb-${result.id}`,
    Title: title,
    Plot: result.overview || 'Plot not available.',
    Poster: getPosterPath(result.poster_path),
    Year: year,
    imdbRating: rating,
    Genre: getGenreName(result.genre_ids),
  };
}

export async function fetchMovieByTitle(input: string | MovieCandidate): Promise<Movie | null> {
  const candidate = normalizeMovieCandidate(input);

  if (!candidate) {
    return null;
  }

  console.log(`[TMDB Search] Verifying: "${candidate.title}"`);

  try {
    const results = await searchMovies(candidate);

    if (results.length === 0) {
      console.warn(`[TMDB Search] 0 results returned for: "${candidate.title}"`);
      return null;
    }

    const result = findVerifiedResult(candidate, results);

    if (!result) {
      console.warn(`[TMDB Search] No verified title match for: "${candidate.title}"`);
      return null;
    }

    return toMovie(result, candidate);
  } catch (err) {
    console.error(`[TMDB Search] Request failed for "${candidate.title}":`, err);
    return null;
  }
}

export async function fetchMoviesByTitles(titles: Array<string | MovieCandidate>): Promise<Movie[]> {
  const promises = titles.map(title => fetchMovieByTitle(title));
  const results = await Promise.all(promises);
  return results.filter((movie): movie is Movie => movie !== null);
}
