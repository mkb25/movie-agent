'use client';

/* eslint-disable @next/next/no-img-element -- Poster URLs may come from a configurable external proxy. */

import { motion } from 'framer-motion';
import { getPosterUrl } from '@/lib/tmdb-shared';
import type { Movie } from '@/lib/tmdb-shared';

interface MovieGridProps {
  movies: Movie[];
  explanation: string;
}

const HIGH_MATCH_THRESHOLD = 85;
const MATCH_SCORE_VARIANCE = 15;
const MATCH_SCORE_OFFSET = 5;
const CARD_STAGGER_SECONDS = 0.1;

function calculateLikability(movie: Movie): number {
  const rating = parseFloat(movie.imdbRating) || 0;
  const base = rating * 10;
  const idHash = movie.imdbID.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const variance = (idHash % MATCH_SCORE_VARIANCE) - MATCH_SCORE_OFFSET;
  
  return Math.min(100, Math.max(0, Math.round(base + variance)));
}

function formatRating(value: string): string {
  return (parseFloat(value) || 0).toFixed(1);
}

function MovieCard({ movie, index }: { movie: Movie; index: number }) {
  const score = calculateLikability(movie);
  const isHighMatch = score >= HIGH_MATCH_THRESHOLD;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * CARD_STAGGER_SECONDS, duration: 0.4 }}
      className="movie-card overflow-hidden hover:-translate-y-1 transition-transform duration-300 relative group"
    >
      <div className="relative aspect-[2/3] w-full">
        <img
          src={getPosterUrl(movie.Poster)}
          alt={movie.Title}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).src = '/placeholder-poster.png';
          }}
        />
        <div className="movie-card-overlay absolute inset-0 opacity-90" />

        <div className={`match-badge absolute top-3 right-3 px-3 py-1 text-sm font-bold backdrop-blur-md
          ${isHighMatch ? 'match-badge-high' : 'match-badge-standard'}
        `}>
          {score}% Match
        </div>
      </div>

      <div className="p-5 absolute bottom-0 left-0 right-0">
        <h3 className="movie-card-title text-lg font-bold font-heading mb-1 truncate">
          {movie.Title}
        </h3>
        <div className="movie-card-meta flex justify-between items-center text-sm mb-2">
          <span>{movie.Year || 'Unknown'}</span>
          <span className="flex items-center gap-1">
            <span className="text-[var(--accent-alt)]">★</span>
            {formatRating(movie.imdbRating)}
          </span>
        </div>
        <p className="movie-card-plot text-xs line-clamp-3 italic">
          {movie.Plot}
        </p>
      </div>
    </motion.div>
  );
}

export default function MovieGrid({ movies, explanation }: MovieGridProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="w-full max-w-6xl mx-auto mt-8"
    >
      <div className="mb-8 text-center">
        <h2 className="text-2xl md:text-3xl font-bold text-glow heading mb-2">
          Your Curated Collection
        </h2>
        <p className="recommendation-copy italic">{explanation}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
        {movies.map((movie, index) => (
          <MovieCard key={movie.imdbID} movie={movie} index={index} />
        ))}
      </div>
    </motion.div>
  );
}
