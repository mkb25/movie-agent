'use server';

import Groq from 'groq-sdk';
import { fetchMoviesByTitles } from '@/lib/tmdb';
import { movieCandidateFromUnknown } from '@/lib/movie-candidates';
import type { Movie } from '@/lib/tmdb';
import type { MovieCandidate } from '@/lib/movie-candidates';

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const MODEL_NAME = 'llama-3.1-8b-instant';
const MAX_MODEL_TOKENS = 512;
const MAX_MOVIE_CANDIDATES = 10;
const MAX_VERIFIED_RECOMMENDATIONS = 6;

const FALLBACK_QUESTION = "Tell me more about what you want to watch.";
const GENERIC_ERROR_QUESTION = "I'm having trouble thinking right now. What kind of movie do you usually like?";
const UNVERIFIED_TITLES_QUESTION =
  "I couldn't verify those titles against TMDB, so I don't want to show you shaky results. Could you give me one more preference, like language, decade, or a film you already like?";
const DEFAULT_RECOMMENDATION_COPY = "Here are some verified recommendations based on what you told me:";

const SYSTEM_PROMPT = `You are an expert movie recommender AI with deep knowledge of global cinema, including regional Indian films (Kannada, Tamil, Telugu, Malayalam, Hindi, etc.), Hollywood classics, and modern blockbusters.

Your goal is to understand the user's mood and specific preferences (genre, language, era, theme) through 1 to 3 cinematic questions.

CONVERSATION FLOW RULES:
1. DO NOT ask multiple questions at once.
2. If the user specifies a language (e.g., Kannada), ONLY recommend movies in that language.
3. If the user specifies a genre (e.g., Horror) and era (e.g., Classic), ensure the recommendations fit both.
4. Recommend only real, released movies. Do not invent titles, directors, ratings, or release years.
5. Provide exactly 8 candidate movies so the app can verify them against TMDB and display the best 6 verified matches.
6. Prefer the official or widely recognized English title when one exists, and include a 4-digit release year for each candidate.
7. AFTER a recommendation, your explanation MUST include a follow-up asking if they want more recommendations of this type or if they want to start a new search.
8. IF the user says "no" or "start over", reset your internal context and start the loop again by asking a fresh question about their next mood.

If you have enough information, respond with this JSON:
{"action": "recommend", "movies": [{"title": "Movie Title 1", "year": "YYYY"}, {"title": "Movie Title 2", "year": "YYYY"}], "explanation": "Your cinematic reasoning + 'Would you like more like these, or should we try something completely different?'"}

If you need more information, respond with this JSON:
{"action": "ask", "question": "Your single cinematic question here."}

ALWAYS return valid JSON.`;

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AgentResponse {
  type: 'question' | 'recommendation';
  content: string; // The text to display to the user
  movies?: Movie[]; // The recommended movies, if type is 'recommendation'
}

type AgentJson = {
  action?: unknown;
  question?: unknown;
  movies?: unknown;
  explanation?: unknown;
};

function asContent(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function coerceMovieCandidates(value: unknown): MovieCandidate[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map(movieCandidateFromUnknown)
    .filter((movie): movie is MovieCandidate => movie !== null)
    .slice(0, MAX_MOVIE_CANDIDATES);
}

function buildMessages(history: ChatMessage[]): ChatMessage[] {
  return [
    {
      role: 'system',
      content: SYSTEM_PROMPT,
    },
    ...history,
  ];
}

function question(content: string): AgentResponse {
  return {
    type: 'question',
    content,
  };
}

function recommendation(content: string, movies: Movie[]): AgentResponse {
  return {
    type: 'recommendation',
    content,
    movies: movies.slice(0, MAX_VERIFIED_RECOMMENDATIONS),
  };
}

async function askGroq(history: ChatMessage[]): Promise<AgentJson> {
  const completion = await groq.chat.completions.create({
    messages: buildMessages(history),
    model: MODEL_NAME,
    temperature: 0.7,
    max_tokens: MAX_MODEL_TOKENS,
    response_format: { type: 'json_object' },
  });

  const responseContent = completion.choices[0]?.message?.content || '{}';
  return JSON.parse(responseContent) as AgentJson;
}

async function handleRecommendation(parsed: AgentJson): Promise<AgentResponse> {
  const candidates = coerceMovieCandidates(parsed.movies);
  const movies = await fetchMoviesByTitles(candidates);

  if (movies.length === 0) {
    return question(UNVERIFIED_TITLES_QUESTION);
  }

  return recommendation(
    asContent(parsed.explanation, DEFAULT_RECOMMENDATION_COPY),
    movies,
  );
}

function logAgentError(error: unknown) {
  const label = error instanceof Error && error.message.includes('TMDB')
    ? 'TMDB API'
    : 'Groq API';

  console.error(`Error with ${label}:`, error);
}

export async function processConversation(history: ChatMessage[]): Promise<AgentResponse> {
  try {
    const parsed = await askGroq(history);

    if (parsed.action === 'recommend') {
      return handleRecommendation(parsed);
    }

    return question(asContent(parsed.question, FALLBACK_QUESTION));
  } catch (error) {
    logAgentError(error);
    return question(GENERIC_ERROR_QUESTION);
  }
}
