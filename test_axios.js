const TMDB_API_KEY = process.env.TMDB_API_KEY || '6507e1bcf03a4cd52dbb8c82034b4dad';
const BASE_URL = 'https://api.themoviedb.org/3';

async function testAxios() {
  const { default: axios } = await import('axios');
  const url = `${BASE_URL}/discover/movie`;

  console.log('Fetching URL with axios:', url);

  try {
    const res = await axios.get(url, {
      params: {
        api_key: TMDB_API_KEY,
        with_genres: '35',
        sort_by: 'popularity.desc',
      },
      timeout: 10000,
    });

    console.log('Status:', res.status);
    console.log('Data results count:', res.data.results?.length);
  } catch (err) {
    console.error('Axios error code:', err.code);
    console.error('Axios error message:', err.message);
    if (err.response) {
      console.error('Response status:', err.response.status);
    }
  }
}

testAxios();
