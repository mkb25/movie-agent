const TMDB_API_KEY = process.env.TMDB_API_KEY || '6507e1bcf03a4cd52dbb8c82034b4dad';
const BASE_URL = 'https://api.themoviedb.org/3';

async function testNodeFetch() {
  const { default: fetch } = await import('node-fetch');
  const url = `${BASE_URL}/movie/popular?api_key=${TMDB_API_KEY}`;

  console.log('Fetching URL with node-fetch:', url);

  try {
    const res = await fetch(url, { timeout: 10000 });
    console.log('Status:', res.status);
    const data = await res.json();
    console.log('Data results count:', data.results?.length);
  } catch (err) {
    console.error('Error type:', err.constructor.name);
    console.error('Error code:', err.code);
    console.error('Error message:', err.message);
    if (err.reason) console.error('Error reason:', err.reason);
  }
}

testNodeFetch();
