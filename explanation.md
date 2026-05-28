# Application Flow: Movie Recommendation Agent

This document explains how the conversational movie recommendation system works, following the migration from TMDB to OMDB.

## 1. User Interaction
The process starts in the chat interface where the user describes what they want to watch (e.g., *"I'm in the mood for a dark sci-fi thriller from the 90s"*).

## 2. AI Agent Reasoning (`src/actions/agent.ts`)
The user's message and chat history are sent to a **Groq-hosted LLM (Llama 3)**.
- **Goal**: Understand the user's intent within 1-3 questions.
- **Decision Logic**:
    - **`ask`**: If the mood is unclear, the agent returns a follow-up question.
    - **`recommend`**: If the agent has enough context, it returns a JSON object containing:
        - `movies`: An array of exactly 6 specific movie titles.
        - `explanation`: A cinematic reasoning for these choices.

## 3. Movie Metadata Fetching (`src/lib/omdb.ts`)
Since the AI only provides titles, the application needs to fetch rich metadata (Posters, Ratings, Plots) to display them properly.
- The app uses the **OMDB API**.
- It performs a batch fetch: calling the `t={title}` endpoint for every movie in the recommendation list concurrently.
- This ensures we get the most accurate data for the exact movies the AI suggested.

## 4. UI Rendering (`src/components/MovieGrid.tsx`)
Once the data is fetched, it is passed to the `MovieGrid` component:
- **Cinematic Presentation**: Movies are displayed in a responsive grid using `framer-motion` for smooth entry animations.
- **Match Scoring**: A deterministic algorithm calculates a "Match %" based on the IMDb rating and the movie's unique ID to give a personalized feel.
- **Rich Details**: Each card shows the poster, release year, IMDb rating, and a plot summary.

## Data Flow Diagram
```mermaid
graph TD
    A[User Message] --> B[Groq LLM / Llama 3]
    B -->|Need more info| C[Ask Question]
    B -->|Ready| D[Recommend Movie Titles]
    D --> E[OMDB API Batch Fetch]
    E --> F[Movie Metadata: Poster, Rating, Plot]
    F --> G[MovieGrid UI Component]
    G --> H[User Views Recommendations]
```

## Environment Dependencies
- `GROQ_API_KEY`: Powers the conversational intelligence.
- `OMDB_API_KEY`: Powers the movie data and imagery.
