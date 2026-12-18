import { NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function configureVapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@squad-study.app';
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function POST(req: Request) {
  try {
    if (!configureVapid()) {
      return NextResponse.json({ ok: false, error: 'VAPID keys not configured' }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ ok: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const body = await req.json();
    const squadCode = typeof body?.squadCode === 'string' ? body.squadCode.trim() : '';
    const excludeEndpoint = typeof body?.excludeEndpoint === 'string' ? body.excludeEndpoint : '';
    if (!squadCode) {
      return NextResponse.json({ ok: false, error: 'Missing squadCode' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('endpoint, subscription')
      .eq('squad_code', squadCode);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const rows = (data || []).filter((r) => r.endpoint && r.endpoint !== excludeEndpoint);
    const payload = JSON.stringify({
      title: body?.title || 'Squad Study',
      body: body?.message || body?.body || '',
      tag: body?.tag || 'squad-study-squad',
      url: body?.url || '/',
      endAt: typeof body?.endAt === 'number' ? body.endAt : null,
      renotify: body?.renotify !== false,
      requireInteraction: Boolean(body?.requireInteraction),
    });

    let sent = 0;
    const staleEndpoints: string[] = [];

    await Promise.all(
      rows.map(async (row) => {
        try {
          await webpush.sendNotification(row.subscription, payload);
          sent += 1;
        } catch (err: unknown) {
          const status = (err as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) {
            staleEndpoints.push(row.endpoint);
          }
        }
      })
    );

    if (staleEndpoints.length > 0) {
      await supabase.from('push_subscriptions').delete().in('endpoint', staleEndpoints);
    }

    return NextResponse.json({
      ok: true,
      total: rows.length,
      sent,
      removedStale: staleEndpoints.length,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Squad push failed' },
      { status: 500 }
    );
  }
}

