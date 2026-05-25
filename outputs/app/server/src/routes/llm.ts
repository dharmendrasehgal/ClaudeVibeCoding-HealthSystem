import { Router, Request, Response, NextFunction } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { authenticate } from '../middleware/authenticate';

const router = Router();

router.use(authenticate);

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? '' });

// ── GET /api/llm/suggest ──────────────────────────────────────────────────────

router.get('/suggest', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const field = (req.query.field as string) ?? '';
    const context = (req.query.context as string) ?? '';

    const prompt = `You are a medical assistant. Suggest a concise completion for the field '${field}'. Context: ${context}. Provide only the suggestion text, no explanation, no extra formatting.`;

    const ollamaUrl = process.env.OLLAMA_URL ?? 'http://localhost:11434';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let aborted = false;
    req.on('close', () => { aborted = true; });

    // ── Try Ollama first ───────────────────────────────────────────────────────
    let ollamaSucceeded = false;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const fetchResponse = await fetch(`${ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'llama3', prompt, stream: true }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (fetchResponse.ok && fetchResponse.body) {
        ollamaSucceeded = true;
        const streamReader = fetchResponse.body.getReader();
        const decoder = new TextDecoder();
        try {
          while (true) {
            if (aborted) break;
            const { done, value } = await streamReader.read();
            if (done) break;
            const lines = decoder.decode(value, { stream: true }).split('\n').filter(Boolean);
            for (const line of lines) {
              try {
                const parsed = JSON.parse(line) as { response?: string; done?: boolean };
                if (parsed.response) res.write(`data: ${parsed.response}\n\n`);
                if (parsed.done) break;
              } catch { /* skip malformed */ }
            }
          }
        } finally {
          streamReader.releaseLock();
        }
      }
    } catch {
      // Ollama unreachable or timed out — fall through to Claude
    }

    // ── Fall back to Claude if Ollama didn't produce output ────────────────────
    if (!ollamaSucceeded && !aborted && process.env.ANTHROPIC_API_KEY) {
      try {
        const stream = await anthropic.messages.stream({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 256,
          messages: [{ role: 'user', content: prompt }],
        });
        for await (const event of stream) {
          if (aborted) break;
          if (
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta'
          ) {
            res.write(`data: ${event.delta.text}\n\n`);
          }
        }
      } catch {
        // Claude also failed — signal unavailable to client
        res.write('data: __UNAVAILABLE__\n\n');
      }
    } else if (!ollamaSucceeded && !aborted) {
      // No API key and Ollama failed
      res.write('data: __UNAVAILABLE__\n\n');
    }

    if (!aborted) res.end();
  } catch (err) {
    next(err);
  }
});

export default router;
