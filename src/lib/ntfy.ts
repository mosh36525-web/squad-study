export interface NtfyPayload {
  topic: string;
  title: string;
  message: string;
  priority?: 'min' | 'low' | 'default' | 'high' | 'urgent';
  tags?: string[];
  delay?: string;
}

export function sanitizeNtfyTopic(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export async function sendNtfyNotification({
  topic,
  title,
  message,
  priority = 'high',
  tags = ['books', 'bell'],
  delay,
}: NtfyPayload): Promise<boolean> {
  const cleanTopic = sanitizeNtfyTopic(topic);
  if (!cleanTopic) return false;

  const headers: Record<string, string> = {
    Title: title,
    Priority: priority,
    Tags: tags.join(','),
  };
  if (delay) {
    headers.Delay = delay;
  }

  try {
    const res = await fetch(`https://ntfy.sh/${encodeURIComponent(cleanTopic)}`, {
      method: 'POST',
      headers,
      body: message,
    });
    return res.ok;
  } catch {
    return false;
  }
}