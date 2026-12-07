// Server-backed Gemini Ask AI provider: calls POST /api/agent/parse-query on matchrv.com,
// which uses the server's GEMINI_API_KEY without needing Firebase web config.
import { isObject } from '../mcp/json';
import type { AiParsedQuery, AskAiProvider } from './types';

export const SERVER_AI_TIMEOUT_MS = 30_000;

export class ServerAskAiProvider implements AskAiProvider {
  readonly id = 'server-ai' as const;
  readonly label = 'MatchRV AI (Gemini)';

  constructor(
    private readonly endpoint: string | null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isAvailable(): boolean {
    return Boolean(this.endpoint);
  }

  async parse(prompt: string): Promise<AiParsedQuery> {
    if (!this.endpoint) throw new Error('MatchRV AI endpoint is not configured.');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), SERVER_AI_TIMEOUT_MS) : null;
    try {
      const response = await this.fetchImpl(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
        signal: controller?.signal,
      });
      const text = await response.text();
      let payload: unknown = null;
      if (text.trim()) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = null;
        }
      }
      if (!response.ok) {
        const msg =
          isObject(payload) && typeof payload.message === 'string' && payload.message.trim()
            ? payload.message.trim()
            : `MatchRV AI returned HTTP ${response.status}`;
        throw new Error(msg);
      }
      const parsed = isObject(payload) && isObject(payload.parsed) ? payload.parsed : payload;
      if (!isObject(parsed)) throw new Error('MatchRV AI returned an invalid response.');
      return parsed as AiParsedQuery;
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        throw new Error('Ask AI timed out after 30 seconds. Please try again.');
      }
      throw e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
