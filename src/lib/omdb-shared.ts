export interface Movie {
  imdbID: string;
  Title: string;
  Plot: string;
  Poster: string;
  Year: string;
  imdbRating: string;
  Genre: string;
}

export function getPosterUrl(path: string | null) {
  if (!path || path === 'N/A') return '/placeholder-poster.png';
  return path; // OMDB provides the full URL for posters
}
