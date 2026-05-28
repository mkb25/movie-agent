import { NextRequest, NextResponse } from 'next/server';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

function getCorsHeaders(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
  };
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
    return NextResponse.json(
      { error: 'Missing required query parameter: path' },
      { status: 400, headers: getCorsHeaders(origin) }
    );
  }

  const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  
  // Validate path to prevent directory traversal or invalid characters
  if (!/^\/[a-zA-Z0-9/_.\\-]+$/.test(safePath)) {
    return NextResponse.json(
      { error: 'Invalid path parameter' },
      { status: 400, headers: getCorsHeaders(origin) }
    );
  }

  const targetUrl = `${TMDB_IMAGE_BASE}${safePath}`;

  try {
    const tmdbResponse = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MovieAgent/1.0)',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
      },
      // In Next.js, fetch is cached by default in standard Route Handlers or we can use next options.
      next: { revalidate: 31536000 }
    });

    if (!tmdbResponse.ok) {
      return NextResponse.json(
        { error: `TMDB returned non-OK status: ${tmdbResponse.status}` },
        { status: tmdbResponse.status, headers: getCorsHeaders(origin) }
      );
    }

    // Read the binary stream of the image
    const imageBuffer = await tmdbResponse.arrayBuffer();
    const contentType = tmdbResponse.headers.get('content-type') || 'image/jpeg';

    const responseHeaders = new Headers();
    responseHeaders.set('Content-Type', contentType);
    responseHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    responseHeaders.set('Vary', 'Accept');

    // Add CORS headers
    Object.entries(getCorsHeaders(origin)).forEach(([k, v]) => {
      responseHeaders.set(k, v);
    });

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Error proxying TMDB image:', error);
    return NextResponse.json(
      { error: `Failed to fetch image from TMDB: ${error instanceof Error ? error.message : String(error)}` },
      { status: 502, headers: getCorsHeaders(origin) }
    );
  }
}
