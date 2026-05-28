'use client';

import { motion } from 'framer-motion';
import { getPosterUrl, Movie } from '@/lib/omdb-shared';

interface MovieGridProps {
  movies: Movie[];
  explanation: string;
}

// A simple deterministic mock "likability" algorithm for demonstration
function calculateLikability(movie: Movie) {
  // Use IMDb rating and ID to generate a consistent "personal score"
  const rating = parseFloat(movie.imdbRating) || 0;
  const base = rating * 10;
  
  // Create a pseudo-random hash from imdbID (e.g., tt0133093)
  const idHash = movie.imdbID.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const variance = (idHash % 15) - 5;
  
  return Math.min(100, Math.max(0, Math.round(base + variance)));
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
        <h2 className="text-2xl md:text-3xl font-light text-glow text-white mb-2">
          Your Curated Collection
        </h2>
        <p className="text-gray-400">{explanation}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
        {movies.map((movie, idx) => {
          const score = calculateLikability(movie);
          const isHighMatch = score >= 85;
          const rating = parseFloat(movie.imdbRating) || 0;

          return (
            <motion.div
              key={movie.imdbID}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.1, duration: 0.4 }}
              className="glass-panel rounded-xl overflow-hidden hover:scale-105 transition-transform duration-300 relative group"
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
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-80" />
                
                {/* Likability Badge */}
                <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-sm font-bold shadow-lg backdrop-blur-md
                  ${isHighMatch ? 'bg-green-500/80 text-white' : 'bg-white/20 text-gray-200'}
                `}>
                  {score}% Match
                </div>
              </div>
              
              <div className="p-5 absolute bottom-0 left-0 right-0">
                <h3 className="text-lg font-bold text-white mb-1 truncate">{movie.Title}</h3>
                <div className="flex justify-between items-center text-sm text-gray-300 mb-2">
                  <span>{movie.Year || 'Unknown'}</span>
                  <span className="flex items-center gap-1">
                    <span className="text-yellow-500">★</span>
                    {rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-xs text-gray-400 line-clamp-3">
                  {movie.Plot}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
