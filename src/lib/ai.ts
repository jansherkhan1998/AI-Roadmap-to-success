const buckets = new Map<string, { count: number; resetAt: number }>();

export class PublicError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function checkRateLimit(key: string, limit = 10, windowMs = 60_000) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  current.count += 1;
  if (current.count > limit) throw new PublicError('Too many AI requests. Please wait a minute and try again.', 429);
}

export function parseJsonContent(content: string): unknown {
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* fall through */ }
    }
    throw new PublicError('The AI returned an invalid response. Please try again.', 502);
  }
}

export async function callGroq(options: { prompt: string; json?: boolean; maxTokens?: number }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new PublicError('AI is temporarily unavailable. Please try again later.', 503);
  const timeout = AbortSignal.timeout(45_000);
  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: timeout,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: 'You are a careful Pakistan examination preparation assistant. Never invent official patterns or sources. Distinguish retrieved facts from estimates. Follow the requested output format exactly.' },
          { role: 'user', content: options.prompt },
        ],
        temperature: 0.2,
        max_tokens: options.maxTokens || 3500,
        ...(options.json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
  } catch (error) {
    console.error('Groq request failed.', error instanceof Error ? error.name : 'unknown');
    throw new PublicError('The AI service timed out or could not be reached. Please try again.', 502);
  }
  const data = await response.json().catch(() => null) as { error?: { message?: string }; choices?: Array<{ message?: { content?: string } }> } | null;
  if (!response.ok) {
    console.error('Groq response error.', response.status, data?.error?.message || 'unknown');
    const status = response.status === 429 ? 429 : 502;
    throw new PublicError(status === 429 ? 'AI rate limits were reached. Please try again shortly.' : 'AI generation failed. Please try again.', status);
  }
  const content = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!content) throw new PublicError('The AI returned an empty response. Please try again.', 502);
  return content;
}
