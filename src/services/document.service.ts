import { db } from '../config/database';
import { documents, documentChunks } from '../db/schema';
import { supabaseAdmin, DOCUMENTS_BUCKET } from '../config/supabase';
import { extractTextFromFile, validateFileSize, validateFileType } from '../utils/pdf-extractor';
import { createSemanticChunks, getDefaultChunkingConfig } from '../utils/chunking';
import { processChunkEmbeddings } from './embedding.service';
import { Result, left, right } from '../utils/result';
import { eq } from 'drizzle-orm';

export interface ProcessDocumentInput {
  userId: string;
  filename: string;
  fileBuffer: Buffer;
  mimeType: string;
  fileSize: number;
}

export interface ProcessDocumentResult {
  documentId: string;
  chunksCount: number;
  embeddingsCount: number;
}

export async function uploadDocumentToStorage(
  userId: string,
  filename: string,
  fileBuffer: Buffer
): Promise<Result<string, string>> {
  const filePath = `${userId}/${Date.now()}-${filename}`;

  const { error } = await supabaseAdmin.storage
    .from(DOCUMENTS_BUCKET)
    .upload(filePath, fileBuffer);

  if (error) {
    return left(`Failed to upload file to storage: ${error.message}`);
  }

  return right(filePath);
}

export async function createDocumentRecord(input: {
  userId: string;
  filename: string;
  storagePath: string;
  fileSize: number;
  mimeType: string;
}): Promise<Result<string, string>> {
  try {
    const [doc] = await db
      .insert(documents)
      .values({
        userId: input.userId,
        filename: input.filename,
        storagePath: input.storagePath,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        status: 'processing',
      })
      .returning({ id: documents.id });

    return right(doc.id);
  } catch (error) {
    return left(`Failed to create document record: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function updateDocumentStatus(
  documentId: string,
  status: 'pending' | 'processing' | 'completed' | 'failed'
): Promise<Result<string, boolean>> {
  try {
    await db
      .update(documents)
      .set({ status, updatedAt: new Date() })
      .where(eq(documents.id, documentId));

    return right(true);
  } catch (error) {
    return left(`Failed to update document status: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function processDocument(
  input: ProcessDocumentInput
): Promise<Result<string, ProcessDocumentResult>> {
  const maxFileSize = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10);
  const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'application/pdf,text/plain').split(',');

  const sizeValidation = validateFileSize(input.fileSize, maxFileSize);
  if (sizeValidation.isLeft) {
    return left(sizeValidation.value);
  }

  const typeValidation = validateFileType(input.mimeType, allowedTypes);
  if (typeValidation.isLeft) {
    return left(typeValidation.value);
  }

  const uploadResult = await uploadDocumentToStorage(
    input.userId,
    input.filename,
    input.fileBuffer
  );

  if (uploadResult.isLeft) {
    return left(uploadResult.value);
  }

  const storagePath = uploadResult.value;

  const docResult = await createDocumentRecord({
    userId: input.userId,
    filename: input.filename,
    storagePath,
    fileSize: input.fileSize,
    mimeType: input.mimeType,
  });

  if (docResult.isLeft) {
    return left(docResult.value);
  }

  const documentId = docResult.value;

  const extractResult = await extractTextFromFile(input.fileBuffer, input.mimeType);

  if (extractResult.isLeft) {
    await updateDocumentStatus(documentId, 'failed');
    return left(extractResult.value);
  }

  const { text } = extractResult.value;

  const chunkingConfig = getDefaultChunkingConfig();
  const chunks = createSemanticChunks(text, chunkingConfig);

  try {
    const insertedChunks = await db
      .insert(documentChunks)
      .values(
        chunks.map((chunk) => ({
          documentId,
          content: chunk.content,
          chunkIndex: chunk.index,
          metadata: chunk.metadata,
        }))
      )
      .returning({ id: documentChunks.id, content: documentChunks.content });

    const embeddingResult = await processChunkEmbeddings(insertedChunks);

    if (embeddingResult.isLeft) {
      await updateDocumentStatus(documentId, 'failed');
      return left(embeddingResult.value);
    }

    await updateDocumentStatus(documentId, 'completed');

    return right({
      documentId,
      chunksCount: chunks.length,
      embeddingsCount: embeddingResult.value.length,
    });
  } catch (error) {
    await updateDocumentStatus(documentId, 'failed');
    return left(`Failed to process chunks: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function getDocumentById(
  documentId: string,
  userId: string
): Promise<Result<string, typeof documents.$inferSelect | null>> {
  try {
    const [doc] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, documentId));

    if (!doc) {
      return right(null);
    }

    if (doc.userId !== userId) {
      return left('Access denied: Document does not belong to user');
    }

    return right(doc);
  } catch (error) {
    return left(`Failed to get document: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function listUserDocuments(
  userId: string
): Promise<Result<string, Array<typeof documents.$inferSelect>>> {
  try {
    const docs = await db
      .select()
      .from(documents)
      .where(eq(documents.userId, userId))
      .orderBy(documents.createdAt);

    return right(docs);
  } catch (error) {
    return left(`Failed to list documents: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function deleteDocument(
  documentId: string,
  userId: string
): Promise<Result<string, boolean>> {
  const docResult = await getDocumentById(documentId, userId);

  if (docResult.isLeft) {
    return left(docResult.value);
  }

  if (!docResult.value) {
    return left('Document not found');
  }

  const doc = docResult.value;

  const { error: storageError } = await supabaseAdmin.storage
    .from(DOCUMENTS_BUCKET)
    .remove([doc.storagePath]);

  if (storageError) {
    return left(`Failed to delete file from storage: ${storageError.message}`);
  }

  try {
    await db.delete(documents).where(eq(documents.id, documentId));
    return right(true);
  } catch (error) {
    return left(`Failed to delete document: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
