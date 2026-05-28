import { NextRequest, NextResponse } from 'next/server';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const IMAGE_CACHE_SECONDS = 31536000;
const VALID_POSTER_PATH = /^\/[a-zA-Z0-9/_.\\-]+$/;
const TMDB_IMAGE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; MovieAgent/1.0)',
  Accept: 'image/webp,image/apng,image/*,*/*;q=0.8',
};

function getCorsHeaders(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
  };
}

function getSafePosterPath(rawPath: string): string | null {
  const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  return VALID_POSTER_PATH.test(safePath) ? safePath : null;
}

function jsonError(message: string, status: number, origin: string | null) {
  return NextResponse.json(
    { error: message },
    { status, headers: getCorsHeaders(origin) },
  );
}

function getImageResponseHeaders(contentType: string, origin: string | null) {
  const headers = new Headers(getCorsHeaders(origin));

  headers.set('Content-Type', contentType);
  headers.set('Cache-Control', `public, max-age=${IMAGE_CACHE_SECONDS}, immutable`);
  headers.set('Vary', 'Accept');

  return headers;
}

export async function OPTIONS(request: NextRequest) {
  const origin = request.headers.get('origin');
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(origin),
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawPath = searchParams.get('path');
  const origin = request.headers.get('origin');

  if (!rawPath) {
    return jsonError('Missing required query parameter: path', 400, origin);
  }

  const safePath = getSafePosterPath(rawPath);
  if (!safePath) {
    return jsonError('Invalid path parameter', 400, origin);
  }

  const targetUrl = `${TMDB_IMAGE_BASE}${safePath}`;

  try {
    const tmdbResponse = await fetch(targetUrl, {
      headers: TMDB_IMAGE_HEADERS,
      next: { revalidate: IMAGE_CACHE_SECONDS },
    });

    if (!tmdbResponse.ok) {
      return jsonError(`TMDB returned non-OK status: ${tmdbResponse.status}`, tmdbResponse.status, origin);
    }

    const imageBuffer = await tmdbResponse.arrayBuffer();
    const contentType = tmdbResponse.headers.get('content-type') || 'image/jpeg';

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: getImageResponseHeaders(contentType, origin),
    });
  } catch (error) {
    console.error('Error proxying TMDB image:', error);
    const message = error instanceof Error ? error.message : String(error);
    return jsonError(`Failed to fetch image from TMDB: ${message}`, 502, origin);
  }
}
