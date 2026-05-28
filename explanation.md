# CineMind Detailed Working

This document explains how the CineMind movie recommendation app works from the first user message to the final movie cards shown on screen. It reflects the current implementation in this repository.

## 1. Application Purpose

CineMind is a conversational movie recommendation app built with Next.js. The user describes a mood, genre, language, era, theme, or atmosphere, and the app uses an AI agent to either ask one clarifying question or return movie recommendation candidates. After the agent chooses titles, the app verifies them through TMDB, fetches metadata and posters, then renders up to six verified results as animated recommendation cards.

The application has three major responsibilities:

- Conversational reasoning: handled by a Groq-hosted Llama model in `src/actions/agent.ts`.
- Movie metadata lookup: handled by the movie data layer in `src/lib/tmdb.ts`, which uses TMDB search.
- User experience: handled by React components in `src/app/page.tsx`, `src/components/ChatInterface.tsx`, `src/components/MovieGrid.tsx`, and `src/components/ThemeToggle.tsx`.

## 2. High-Level Runtime Flow

1. The user opens the home page.
2. `src/app/page.tsx` renders the CineMind heading, theme toggle, and chat interface.
3. `ChatInterface` starts with a welcome assistant message.
4. The user enters a message such as "I want a slow, emotional Kannada drama."
5. `ChatInterface` appends the user message to local chat history and calls `processConversation`.
6. `processConversation` sends the conversation history plus a strict system prompt to Groq.
7. The LLM returns JSON with either:
   - `action: "ask"` when it needs one more detail.
   - `action: "recommend"` when it has enough context.
8. If the response is a question, the UI displays it as the next assistant bubble.
9. If the response is a recommendation, the app fetches metadata for each movie title.
10. The fetched movies are passed to `MovieGrid`.
11. `MovieGrid` renders up to six verified movie cards with poster, title, year, rating, plot, and a deterministic match score.

## 3. Frontend Entry Point

The home screen is defined in `src/app/page.tsx`.

It renders:

- The main app shell.
- A `ThemeToggle` button in the top-right corner.
- The brand title, "CineMind."
- The subtitle: "A contemplative film guide for the mood beneath the mood."
- The main `ChatInterface` component.

The page itself does not own the recommendation logic. It acts as the composition layer that places the interface on screen.

## 4. Theme Initialization

The root layout is defined in `src/app/layout.tsx`.

Before React hydrates, the layout injects a small script that reads `localStorage` for `cinemind-theme`. If a saved value exists, it applies either `light` or `dark` to `document.documentElement.dataset.theme`. If there is no saved preference, the script checks the user's system color scheme and falls back to light mode when needed.

This early script prevents a visible theme flash during page load.

`ThemeToggle` in `src/components/ThemeToggle.tsx` handles user-controlled switching:

- It reads the current theme with `useSyncExternalStore`.
- It stores changes in `localStorage`.
- It updates `document.documentElement.dataset.theme`.
- It dispatches a custom `cinemind-theme-change` event so subscribers can update consistently.

## 5. Chat Interface State

`src/components/ChatInterface.tsx` is the main client-side interaction component.

It keeps four pieces of React state:

- `messages`: the chat history shown in the conversation.
- `input`: the current value of the text input.
- `isLoading`: whether the app is waiting for the agent and metadata fetch.
- `recommendationData`: the latest recommendation response, including fetched movies.

The component starts with one assistant message welcoming the user and asking for the desired mood or atmosphere.

When the user submits the form:

1. Empty input and duplicate submissions are ignored.
2. A user message is created from the input.
3. The new message is appended to the visible history.
4. The input is cleared.
5. Loading state is enabled.
6. Existing recommendation cards are cleared.
7. `processConversation(newHistory)` is called.

When the server action returns:

- For `type: "question"`, the returned question is appended as an assistant message.
- For `type: "recommendation"`, a short assistant message is appended and the detailed recommendation data is stored in `recommendationData`.

The component also scrolls to the latest message or recommendation whenever the conversation changes.

## 6. Server Action and AI Agent

The core agent lives in `src/actions/agent.ts`.

The file is marked with `'use server'`, which means `processConversation` runs on the server side. This is important because the Groq API key should stay server-side and should not be exposed to the browser.

The agent builds a system prompt that tells the model to behave as an expert movie recommender. The prompt includes several rules:

- Understand the user's mood and preferences in one to three cinematic questions.
- Ask only one question at a time.
- Respect language constraints, such as Kannada, Tamil, Telugu, Malayalam, Hindi, or English.
- Respect genre and era constraints.
- Recommend exactly eight real movie candidates with title and release year, so the app can verify and display up to six.
- After recommendations, include a follow-up asking whether the user wants more like those or a new search.
- If the user wants to start over, reset context and ask about the next mood.
- Always return valid JSON.

The action sends the system prompt and chat history to Groq using:

- Model: `llama-3.1-8b-instant`
- Temperature: `0.7`
- Max tokens: `512`
- Response format: JSON object

The expected model response has one of these shapes:

```json
{
  "action": "ask",
  "question": "A single clarifying question."
}
```

```json
{
  "action": "recommend",
  "movies": [
    { "title": "Movie Title 1", "year": "YYYY" },
    { "title": "Movie Title 2", "year": "YYYY" }
  ],
  "explanation": "Why these films fit, plus a follow-up question."
}
```

After receiving the model output, `processConversation` parses the JSON and branches on `parsed.action`.

If the action is `ask`, it returns:

```ts
{
  type: 'question',
  content: parsed.question
}
```

If the action is `recommend`, it first coerces the model output into title/year candidates, then calls `fetchMoviesByTitles`. The app asks the model for eight candidates, verifies them through TMDB, and displays up to six verified matches:

```ts
{
  type: 'recommendation',
  content: parsed.explanation,
  movies: movies.slice(0, 6)
}
```

If none of the candidates can be verified, the action returns a follow-up question instead of rendering untrusted movie cards.

## 7. Movie Metadata Lookup

The movie data layer is located in `src/lib/tmdb.ts`.

The returned TypeScript shape still uses legacy display field names such as `Title`, `Plot`, `Poster`, `Year`, `imdbRating`, and `imdbID` because the UI is already built around that interface.

The lookup process works like this:

1. `fetchMoviesByTitles` receives an array of title/year candidates from the AI agent.
2. It maps each candidate to `fetchMovieByTitle`.
3. It runs all movie searches concurrently with `Promise.all`.
4. It removes null or unverified results before returning the final movie array.

`fetchMovieByTitle` searches TMDB with:

```text
https://api.themoviedb.org/3/search/movie
```

The query includes:

- `api_key`
- `query`
- `include_adult=false`
- `language=en-US`
- `page=1`

When TMDB returns results, the app does not blindly trust the first search result. It compares the requested title against TMDB's `title` and `original_title`, applies a conservative fuzzy score, uses the release year as a small tie-breaker when provided, and only accepts a result that looks like the same movie. The verified result is then converted into the app's shared `Movie` interface:

- `imdbID`: generated as `tmdb-{id}`.
- `Title`: TMDB title.
- `Plot`: TMDB overview or a simple "not available" message.
- `Poster`: proxied poster URL or `/placeholder-poster.png`.
- `Year`: release year extracted from `release_date`.
- `imdbRating`: TMDB vote average formatted to one decimal place.
- `Genre`: first genre name mapped from TMDB genre IDs.

If TMDB has no result, a request fails, or the returned titles do not match the candidate closely enough, the data layer returns `null`. This prevents LLM hallucinations from becoming fabricated movie cards.

## 8. Shared Movie Type

The shared movie contract is defined in `src/lib/tmdb-shared.ts`.

```ts
export interface Movie {
  imdbID: string;
  Title: string;
  Plot: string;
  Poster: string;
  Year: string;
  imdbRating: string;
  Genre: string;
}
```

The same file also exports `getPosterUrl`, which returns `/placeholder-poster.png` if a poster is missing or marked as `N/A`. Otherwise, it returns the provided poster path unchanged.

This shared file allows both the metadata layer and React components to agree on the same movie shape.

## 9. Poster Proxy

TMDB poster URLs are not used directly in the movie cards. Instead, poster paths are routed through a proxy.

There are two proxy implementations:

- `src/app/api/proxy/route.ts`: a Next.js route handler for local or app-hosted proxying.
- `worker/index.js`: a Cloudflare Worker implementation for edge deployment.

The local Next.js proxy accepts:

```text
/api/proxy?path=/poster-path.jpg
```

It then:

1. Reads the `path` query parameter.
2. Normalizes it to begin with `/`.
3. Validates the path to block invalid characters and traversal-style input.
4. Fetches the poster from `https://image.tmdb.org/t/p/w500`.
5. Returns the image bytes with the original content type.
6. Adds CORS headers.
7. Adds long-lived cache headers.

The Cloudflare Worker performs the same basic job, with additional edge cache handling. It was added because some networks can have trouble loading `image.tmdb.org` directly. The app can use the Worker by setting `IMAGE_PROXY_URL` to the deployed Worker URL.

## 10. Recommendation Rendering

Recommendations are rendered by `src/components/MovieGrid.tsx`.

The component receives:

- `movies`: the fetched movie metadata array.
- `explanation`: the agent's reasoning text.

It displays a heading, the explanation, and a responsive grid of movie cards.

Each card includes:

- Poster image.
- Generated match badge.
- Movie title.
- Release year.
- Rating.
- Plot summary.

Framer Motion is used for entry animation:

- The whole grid fades and slides in.
- Each movie card fades and scales in with a small stagger based on index.

## 11. Match Score Calculation

The match percentage is deterministic, not AI-generated.

`calculateLikability` in `MovieGrid` works by:

1. Parsing the movie rating.
2. Multiplying it by 10 to create a base score.
3. Creating a small hash from the movie ID.
4. Adding a bounded variance.
5. Clamping the result between 0 and 100.

This makes the score feel personalized while staying stable between renders for the same movie.

Movies with a score of `85` or higher get the high-match badge style. All others use the standard badge style.

## 12. Styling

Global styles live in `src/app/globals.css`.

The app uses Tailwind CSS plus custom CSS variables. Theme colors are controlled through CSS variables on `:root` and `:root[data-theme="dark"]`.

The main visual system includes:

- A literary, cinematic typography style.
- Light and dark themes.
- Glass-like panels for assistant messages and the theme toggle.
- Rounded movie cards with poster overlays.
- Accent colors for buttons, headings, and match badges.
- Stable card proportions using poster aspect ratio.

## 13. Error Handling

The app has several fallback paths:

- If Groq or JSON parsing fails, `processConversation` logs the error and returns a generic assistant question.
- If TMDB lookup or title verification fails for a candidate, the app drops that candidate instead of rendering a fabricated card.
- If a poster image fails to load in the browser, `MovieGrid` swaps it to `/placeholder-poster.png`.
- If the proxy receives no `path`, it returns HTTP 400.
- If the proxy receives an invalid path, it returns HTTP 400.
- If TMDB image fetching fails, the proxy returns an error response.

These fallbacks keep the chat usable even when external services fail.

## 14. Environment Variables

The app expects these environment variables:

- `GROQ_API_KEY`: used by the server action to call the Groq model.
- `TMDB_API_KEY`: used by the movie metadata layer to search TMDB. A development fallback key exists in `src/lib/tmdb.ts`, but deployments should provide their own key.
- `IMAGE_PROXY_URL`: optional; overrides the default local `/api/proxy` poster route.

Do not commit real API keys to the repository. Keep them in `.env.local`, `.env`, or the deployment platform's secret manager, depending on the environment.

## 15. Local Development

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Run linting:

```bash
npm run lint
```

Build for production:

```bash
npm run build
```

## 16. Detailed Data Flow Diagram

```mermaid
sequenceDiagram
    participant User
    participant Chat as ChatInterface
    participant Agent as processConversation
    participant Groq as Groq Llama Model
    participant TMDB as TMDB Search API
    participant Proxy as Image Proxy
    participant Grid as MovieGrid

    User->>Chat: Enters mood or preference
    Chat->>Chat: Append user message and set loading
    Chat->>Agent: Send chat history
    Agent->>Groq: Send system prompt and history
    Groq-->>Agent: Return JSON action

    alt Needs more context
        Agent-->>Chat: type = question
        Chat->>User: Show assistant question
    else Has enough context
        Agent->>TMDB: Search each recommended title
        TMDB-->>Agent: Return metadata and poster paths
        Agent-->>Chat: type = recommendation with movies
        Chat->>Grid: Pass movies and explanation
        Grid->>Proxy: Load poster images through proxy URLs
        Proxy->>TMDB: Fetch poster bytes
        Proxy-->>Grid: Return cached image response
        Grid->>User: Show animated movie cards
    end
```

## 17. Implementation Notes

- The `Movie` interface still uses legacy display field names even though the data source is currently TMDB.
- `test_axios.js` and `test_node_fetch.js` are quick connectivity scripts for TMDB.
- The server action relies on valid JSON from the model. The `response_format` option helps, but the catch block still protects the UI from malformed responses.
- The UI stores conversation state in memory only. Refreshing the page resets the chat.
- The AI chooses titles; TMDB only enriches those choices with metadata.

## 18. End-to-End Summary

CineMind works by separating reasoning from presentation. The AI agent decides what to ask or recommend. The metadata layer turns raw titles into display-ready movie objects. The image proxy makes posters more reliable. The React UI manages conversation state and renders the final results with animation, theme support, and graceful fallbacks.
