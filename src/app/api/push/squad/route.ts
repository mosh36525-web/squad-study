import { NextResponse } from 'next/server';
import * as webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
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
    const excludeEndpoint = typeof body?.excludeEndpoint === 'string' ? body.excludeEndpoint.trim() : '';
    const allowFallback = body?.allowFallback !== false;

    if (!squadCode && !allowFallback) {
      return NextResponse.json({ ok: false, error: 'Missing squadCode' }, { status: 400 });
    }

    let matchedBy: 'squad_code' | 'fallback_all' = 'squad_code';
    let rows: Array<{ endpoint: string; subscription: webpush.PushSubscription }> = [];

    if (squadCode) {
      const { data, error } = await supabase
        .from('push_subscriptions')
        .select('endpoint, subscription')
        .ilike('squad_code', squadCode);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
      rows = (data || []).filter((r) => r.endpoint && r.endpoint !== excludeEndpoint);
    }

    if (rows.length === 0 && allowFallback) {
      const { data: allData, error: allError } = await supabase
        .from('push_subscriptions')
        .select('endpoint, subscription')
        .order('updated_at', { ascending: false })
        .limit(50);

      if (allError) {
        return NextResponse.json({ ok: false, error: allError.message }, { status: 500 });
      }
      rows = (allData || []).filter((r) => r.endpoint && r.endpoint !== excludeEndpoint);
      matchedBy = 'fallback_all';
    }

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
    const errors: Array<{ endpoint: string; statusCode?: number; message: string }> = [];

    await Promise.all(
      rows.map(async (row) => {
        try {
          await webpush.sendNotification(row.subscription, payload);
          sent += 1;
        } catch (err: unknown) {
          const status = (err as { statusCode?: number })?.statusCode;
          const msg = err instanceof Error ? err.message : 'Push failed';
          if (status === 404 || status === 410) {
            staleEndpoints.push(row.endpoint);
          }
          if (errors.length < 5) {
            errors.push({
              endpoint: row.endpoint.slice(0, 48),
              statusCode: status,
              message: msg.slice(0, 180),
            });
          }
        }
      })
    );

    if (staleEndpoints.length > 0) {
      await supabase.from('push_subscriptions').delete().in('endpoint', staleEndpoints);
    }

    return NextResponse.json({
      ok: true,
      matchedBy,
      total: rows.length,
      sent,
      removedStale: staleEndpoints.length,
      errors,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Squad push failed' },
      { status: 500 }
    );
  }
}
