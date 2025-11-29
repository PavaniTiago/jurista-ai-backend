import { Hono } from 'hono';
import { authMiddleware, getAuthUser } from '../middleware/auth.middleware';
import { queryDocument } from '../services/rag.service';

const query = new Hono();

query.use('/*', authMiddleware);

query.post('/', async (c) => {
  const user = getAuthUser(c);
  const body = await c.req.json();

  const { documentId, question, maxContextChunks } = body;

  if (!documentId || !question) {
    return c.json(
      { error: 'documentId and question are required' },
      400
    );
  }

  if (typeof question !== 'string' || question.trim().length === 0) {
    return c.json(
      { error: 'question must be a non-empty string' },
      400
    );
  }

  const result = await queryDocument({
    documentId,
    question: question.trim(),
    userId: user.id,
    maxContextChunks,
  });

  if (result.isLeft) {
    return c.json({ error: result.value }, 400);
  }

  return c.json({
    answer: result.value.answer,
    sources: result.value.sources,
    model: result.value.model,
  });
});

export default query;
