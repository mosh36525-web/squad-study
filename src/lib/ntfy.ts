export interface NtfyPayload {
  topic: string;
  title: string;
  message: string;
  priority?: 'min' | 'low' | 'default' | 'high' | 'urgent';
  tags?: string[];
  delay?: string;
}

export function sanitizeNtfyTopic(raw: string): string {
  return raw.trim().slice(0, 64);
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

  try {
    const res = await fetch('/api/ntfy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: cleanTopic,
        title,
        message,
        priority,
        tags,
        delay,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}