import { NextRequest, NextResponse } from 'next/server';

function toAsciiHeaderValue(input: string, fallback: string): string {
  const cleaned = input.replace(/[^\x20-\x7E]/g, '').trim();
  return (cleaned || fallback).slice(0, 120);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      topic?: string;
      title?: string;
      message?: string;
      priority?: string;
      tags?: string[];
      delay?: string;
    };

    const topic = (body.topic || '').trim().slice(0, 64);
    const message = (body.message || '').trim();
    if (!topic || !message) {
      return NextResponse.json(
        { ok: false, error: 'Missing topic or message' },
        { status: 400 },
      );
    }

    const headers: Record<string, string> = {
      'Title': toAsciiHeaderValue(body.title || 'Squad Study', 'Squad Study'),
      'Priority': body.priority || 'high',
    };

    if (body.tags && body.tags.length > 0) {
      const safeTags = body.tags
        .map((t) => t.replace(/[^a-zA-Z0-9_-]/g, ''))
        .filter(Boolean);
      if (safeTags.length > 0) {
        headers['Tags'] = safeTags.join(',');
      }
    }

    if (body.delay) {
      headers['Delay'] = body.delay;
    }

    const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: 'POST',
      headers,
      body: message,
    });

    const text = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: res.status,
          topic,
          error: text.slice(0, 200) || `HTTP ${res.status}`,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      status: res.status,
      topic,
      ntfyResponse: text.slice(0, 200),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Network error',
      },
      { status: 500 },
    );
  }
}