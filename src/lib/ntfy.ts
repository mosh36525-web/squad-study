export function sanitizeNtfyTopic(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/ntfy\.sh\//i, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export async function sendNtfyNotification(opts: {
  topic: string;
  title: string;
  message: string;
  priority?: 'min' | 'low' | 'default' | 'high' | 'urgent';
  tags?: string[];
}): Promise<boolean> {
  const topic = sanitizeNtfyTopic(opts.topic);
  if (!topic || typeof window === 'undefined') return false;

  try {
    const headers: Record<string, string> = {
      'Title': encodeURIComponent(opts.title).replace(/%20/g, ' '),
      'Priority': opts.priority ?? 'default',
    };
    if (opts.tags && opts.tags.length > 0) {
      headers['Tags'] = opts.tags.join(',');
    }

    const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: 'POST',
      headers,
      body: opts.message,
    });
    return res.ok;
  } catch {
    return false;
  }
}