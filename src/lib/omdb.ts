import dns from 'node:dns';
import type { Movie } from './omdb-shared';

dns.setDefaultResultOrder('ipv4first');

export type { Movie } from './omdb-shared';
export { getPosterUrl } from './omdb-shared';

const TMDB_API_KEY = process.env.TMDB_API_KEY || '6507e1bcf03a4cd52dbb8c82034b4dad';
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_PROXY_URL = process.env.IMAGE_PROXY_URL || '/api/proxy';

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
  if (!genreIds || genreIds.length === 0) return 'Drama';
  return GENRE_MAP[genreIds[0]] || 'Drama';
}

// Fetch movie details from TMDB using Search API
export async function fetchMovieByTitle(title: string): Promise<Movie | null> {
  if (!TMDB_API_KEY) {
    console.warn('[TMDB Search] TMDB_API_KEY not set, using mock fallback.');
    return getFallbackMovie(title);
  }

  const query = encodeURIComponent(title);
  const url = `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${query}&include_adult=false&language=en-US&page=1`;

  console.log(`[TMDB Search] Searching for: "${title}" | URL: ${url}`);

  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
      next: { revalidate: 86400 }, // Cache search queries for 24 hours
    });

    if (!res.ok) {
      console.error(`[TMDB Search] Error response for "${title}": ${res.status}`);
      return getFallbackMovie(title);
    }

    const data = await res.json();
    const results = data.results || [];

    if (results.length === 0) {
      console.warn(`[TMDB Search] 0 results returned for: "${title}"`);
      return getFallbackMovie(title);
    }

    // Grab the first, most popular match
    const result = results[0];
    const year = result.release_date ? result.release_date.split('-')[0] : 'N/A';
    const rating = result.vote_average ? result.vote_average.toFixed(1) : 'N/A';
    const genre = getGenreName(result.genre_ids);
    
    // Construct the poster URL proxied through our image worker/proxy route
    let posterUrl = '/placeholder-poster.png';
    if (result.poster_path) {
      posterUrl = `${IMAGE_PROXY_URL}?path=${encodeURIComponent(result.poster_path)}`;
    }

    console.log(`[TMDB Search] Success! Found: "${result.title}" (${year}) | Rating: ${rating} | Poster: ${posterUrl}`);

    return {
      imdbID: `tmdb-${result.id}`,
      Title: result.title,
      Plot: result.overview || 'Plot not available.',
      Poster: posterUrl,
      Year: year,
      imdbRating: rating,
      Genre: genre,
    };
  } catch (err) {
    console.error(`[TMDB Search] Request failed for "${title}":`, err);
    return getFallbackMovie(title);
  }
}

// Fallback movie generator if TMDB search fails or has no keys
function getFallbackMovie(title: string): Movie {
  return {
    imdbID: `fallback-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    Title: title,
    Plot: 'Plot summary not available. TMDB search failed or returned no matches.',
    Poster: '/placeholder-poster.png',
    Year: 'N/A',
    imdbRating: 'N/A',
    Genre: 'Drama',
  };
}

export async function fetchMoviesByTitles(titles: string[]): Promise<Movie[]> {
  const promises = titles.map(title => fetchMovieByTitle(title));
  const results = await Promise.all(promises);
  return results.filter((movie): movie is Movie => movie !== null);
}
