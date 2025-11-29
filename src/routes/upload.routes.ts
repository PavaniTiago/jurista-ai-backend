import { Hono } from 'hono';
import { authMiddleware, getAuthUser } from '../middleware/auth.middleware';
import { processDocument, listUserDocuments, getDocumentById, deleteDocument } from '../services/document.service';

const upload = new Hono();

upload.use('/*', authMiddleware);

upload.post('/', async (c) => {
  const user = getAuthUser(c);
  const body = await c.req.parseBody();

  const file = body['file'];

  if (!file || typeof file === 'string') {
    return c.json({ error: 'File is required' }, 400);
  }

  const fileBuffer = Buffer.from(await file.arrayBuffer());
  const filename = file.name;
  const mimeType = file.type;
  const fileSize = fileBuffer.length;

  const result = await processDocument({
    userId: user.id,
    filename,
    fileBuffer,
    mimeType,
    fileSize,
  });

  if (result.isLeft) {
    return c.json({ error: result.value }, 400);
  }

  return c.json({
    documentId: result.value.documentId,
    filename,
    chunksCount: result.value.chunksCount,
    embeddingsCount: result.value.embeddingsCount,
    message: 'Document processed successfully',
  }, 201);
});

upload.get('/', async (c) => {
  const user = getAuthUser(c);

  const result = await listUserDocuments(user.id);

  if (result.isLeft) {
    return c.json({ error: result.value }, 500);
  }

  return c.json({
    documents: result.value,
    total: result.value.length,
  });
});

upload.get('/:id', async (c) => {
  const user = getAuthUser(c);
  const documentId = c.req.param('id');

  const result = await getDocumentById(documentId, user.id);

  if (result.isLeft) {
    return c.json({ error: result.value }, 403);
  }

  if (!result.value) {
    return c.json({ error: 'Document not found' }, 404);
  }

  return c.json({ document: result.value });
});

upload.delete('/:id', async (c) => {
  const user = getAuthUser(c);
  const documentId = c.req.param('id');

  const result = await deleteDocument(documentId, user.id);

  if (result.isLeft) {
    return c.json({ error: result.value }, 400);
  }

  return c.json({ message: 'Document deleted successfully' });
});

export default upload;
