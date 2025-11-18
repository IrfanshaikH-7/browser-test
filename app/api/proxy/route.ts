import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get('url');
  
  if (!url) {
    return NextResponse.json({ error: 'URL parameter required' }, { status: 400 });
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    });

    let html = await response.text();
    
    // Inject base tag to fix relative URLs
    const baseUrl = new URL(url).origin;
    html = html.replace(
      '<head>',
      `<head><base href="${baseUrl}/">`
    );

    // Fix form actions to go through proxy
    html = html.replace(
      /action="([^"]+)"/g,
      (match, action) => {
        if (action.startsWith('http')) {
          return `action="/api/proxy?url=${encodeURIComponent(action)}"`;
        }
        return match;
      }
    );

    // Fix links to go through proxy
    html = html.replace(
      /href="([^"]+)"/g,
      (match, href) => {
        if (href.startsWith('http') && !href.includes('css') && !href.includes('js')) {
          return `href="/api/proxy?url=${encodeURIComponent(href)}"`;
        }
        return match;
      }
    );
    
    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch URL' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const url = request.nextUrl.searchParams.get('url');
  
  if (!url) {
    return NextResponse.json({ error: 'URL parameter required' }, { status: 400 });
  }

  try {
    const body = await request.text();
    const contentType = request.headers.get('content-type') || 'application/x-www-form-urlencoded';

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Content-Type': contentType,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      body: body,
      redirect: 'follow',
    });

    let html = await response.text();
    
    const baseUrl = new URL(url).origin;
    html = html.replace(
      '<head>',
      `<head><base href="${baseUrl}/">`
    );
    
    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to post to URL' }, { status: 500 });
  }
}
