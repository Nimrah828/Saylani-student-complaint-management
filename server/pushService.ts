import crypto from 'crypto';

export interface PushTokenEntry {
  userId: string;
  expoPushToken: string;
  platform: 'ios' | 'android' | 'web';
  updatedAt: string;
}

// In-memory + lightweight registry for Expo push tokens registered by the mobile app.
const pushTokens = new Map<string, PushTokenEntry[]>();

export function registerExpoPushToken(
  userId: string,
  expoPushToken: string,
  platform: 'ios' | 'android' | 'web' = 'android'
): PushTokenEntry {
  const entry: PushTokenEntry = {
    userId,
    expoPushToken: expoPushToken.trim(),
    platform,
    updatedAt: new Date().toISOString(),
  };
  const existing = (pushTokens.get(userId) || []).filter(
    (t) => t.expoPushToken !== entry.expoPushToken
  );
  existing.push(entry);
  pushTokens.set(userId, existing);
  return entry;
}

export function getRegisteredTokensCount(): number {
  let total = 0;
  pushTokens.forEach((arr) => {
    total += arr.length;
  });
  return total;
}

/**
 * Sends push notifications via Expo's Push API when valid ExponentPushToken values
 * are registered by the React Native companion app.
 */
export async function dispatchExpoPush(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string> = {}
): Promise<{ attempted: number; delivered: number }> {
  const entries = pushTokens.get(userId) || [];
  const valid = entries.filter(
    (e) =>
      e.expoPushToken.startsWith('ExponentPushToken[') ||
      e.expoPushToken.startsWith('ExpoPushToken[')
  );
  if (valid.length === 0) {
    return { attempted: 0, delivered: 0 };
  }

  const messages = valid.map((entry) => ({
    to: entry.expoPushToken,
    sound: 'default',
    title,
    body,
    data: { ...data, messageId: crypto.randomUUID() },
  }));

  try {
    const resp = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });
    if (!resp.ok) {
      return { attempted: messages.length, delivered: 0 };
    }
    return { attempted: messages.length, delivered: messages.length };
  } catch {
    return { attempted: messages.length, delivered: 0 };
  }
}
