'use server';

import Groq from 'groq-sdk';
import { fetchMoviesByTitles, Movie } from '@/lib/omdb';

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AgentResponse {
  type: 'question' | 'recommendation';
  content: string; // The text to display to the user
  movies?: Movie[]; // The recommended movies, if type is 'recommendation'
}

export async function processConversation(history: ChatMessage[]): Promise<AgentResponse> {
  const systemPrompt: ChatMessage = {
    role: 'system',
    content: `You are an expert movie recommender AI with deep knowledge of global cinema, including regional Indian films (Kannada, Tamil, Telugu, Malayalam, Hindi, etc.), Hollywood classics, and modern blockbusters.

Your goal is to understand the user's mood and specific preferences (genre, language, era, theme) through 1 to 3 cinematic questions.

CONVERSATION FLOW RULES:
1. DO NOT ask multiple questions at once.
2. If the user specifies a language (e.g., Kannada), ONLY recommend movies in that language.
3. If the user specifies a genre (e.g., Horror) and era (e.g., Classic), ensure the recommendations fit both.
4. Provide exactly 6 movie titles that are highly rated and relevant.
5. AFTER a recommendation, your explanation MUST include a follow-up asking if they want more recommendations of this type or if they want to start a new search.
6. IF the user says "no" or "start over", reset your internal context and start the loop again by asking a fresh question about their next mood.

If you have enough information, respond with this JSON:
{"action": "recommend", "movies": ["Movie Title 1", "Movie Title 2", ...], "explanation": "Your cinematic reasoning + 'Would you like more like these, or should we try something completely different?'"}

If you need more information, respond with this JSON:
{"action": "ask", "question": "Your single cinematic question here."}

ALWAYS return valid JSON.`
  };

  const messages = [systemPrompt, ...history];

  try {
    const completion = await groq.chat.completions.create({
      messages: messages,
      model: 'llama-3.1-8b-instant',
      temperature: 0.7,
      max_tokens: 256,
      response_format: { type: 'json_object' },
    });

    const responseContent = completion.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(responseContent);

    if (parsed.action === 'recommend') {
      // Fetch movies from OMDB
      const movies = await fetchMoviesByTitles(parsed.movies || []);

      return {
        type: 'recommendation',
        content: parsed.explanation || "Here are some recommendations based on what you told me:",
        movies: movies.slice(0, 6) // Return top 6 movies
      };
    } else {
      return {
        type: 'question',
        content: parsed.question || "Tell me more about what you want to watch.",
      };
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('OMDB')) {
      console.error('Error with OMDB API:', error);
    } else {
      console.error('Error with Groq API:', error);
    }
    return {
      type: 'question',
      content: "I'm having trouble thinking right now. What kind of movie do you usually like?",
    };
  }
}
