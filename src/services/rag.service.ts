import { db } from '../config/database';
import { documentChunks, documentEmbeddings, documents } from '../db/schema';
import { openai, LLM_MODEL, MAX_CONTEXT_CHUNKS } from '../config/openai';
import { generateEmbedding } from './embedding.service';
import { Result, left, right } from '../utils/result';
import { eq, sql } from 'drizzle-orm';
import { cosineDistance } from 'drizzle-orm';

export interface QueryInput {
  documentId: string;
  question: string;
  userId: string;
  maxContextChunks?: number;
}

export interface SourceChunk {
  content: string;
  chunkIndex: number;
  similarity: number;
  metadata: any;
}

export interface QueryResult {
  answer: string;
  sources: SourceChunk[];
  model: string;
}

export async function findSimilarChunks(
  documentId: string,
  queryEmbedding: number[],
  topK: number = MAX_CONTEXT_CHUNKS
): Promise<Result<string, SourceChunk[]>> {
  try {
    const similarity = sql<number>`1 - (${cosineDistance(
      documentEmbeddings.embedding,
      queryEmbedding
    )})`;

    const results = await db
      .select({
        content: documentChunks.content,
        chunkIndex: documentChunks.chunkIndex,
        metadata: documentChunks.metadata,
        similarity,
      })
      .from(documentEmbeddings)
      .innerJoin(documentChunks, eq(documentEmbeddings.chunkId, documentChunks.id))
      .where(eq(documentChunks.documentId, documentId))
      .orderBy(sql`${similarity} DESC`)
      .limit(topK);

    const chunks: SourceChunk[] = results.map((r) => ({
      content: r.content,
      chunkIndex: r.chunkIndex,
      similarity: r.similarity,
      metadata: r.metadata,
    }));

    return right(chunks);
  } catch (error) {
    return left(`Failed to search similar chunks: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export function buildPrompt(question: string, sources: SourceChunk[]): string {
  const context = sources
    .map((source, index) => {
      return `[Trecho ${index + 1} - Relevância: ${(source.similarity * 100).toFixed(1)}%]\n${source.content}`;
    })
    .join('\n\n');

  return `Você é um assistente jurídico especializado em análise de contratos. Sua tarefa é responder perguntas baseando-se ESTRITAMENTE no contexto fornecido do documento.

IMPORTANTE:
- Responda APENAS com informações presentes no contexto fornecido
- Se a informação não estiver no contexto, diga claramente que não encontrou a informação no documento
- Cite os trechos relevantes quando apropriado
- Seja preciso e objetivo
- Use linguagem jurídica apropriada

CONTEXTO DO DOCUMENTO:
${context}

PERGUNTA DO USUÁRIO:
${question}

RESPOSTA:`;
}

export async function queryLLM(
  prompt: string
): Promise<Result<string, string>> {
  try {
    const response = await openai.chat.completions.create({
      model: LLM_MODEL,
      messages: [
        {
          role: 'system',
          content: 'Você é um assistente jurídico especializado em análise de contratos.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 1000,
    });

    const answer = response.choices[0]?.message?.content;

    if (!answer) {
      return left('No response generated from LLM');
    }

    return right(answer);
  } catch (error) {
    return left(`Failed to query LLM: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function verifyDocumentAccess(
  documentId: string,
  userId: string
): Promise<Result<string, boolean>> {
  try {
    const [doc] = await db
      .select({ userId: documents.userId })
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);

    if (!doc) {
      return left('Document not found');
    }

    if (doc.userId !== userId) {
      return left('Access denied: Document does not belong to user');
    }

    return right(true);
  } catch (error) {
    return left(`Failed to verify document access: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function queryDocument(
  input: QueryInput
): Promise<Result<string, QueryResult>> {
  const accessResult = await verifyDocumentAccess(input.documentId, input.userId);

  if (accessResult.isLeft) {
    return left(accessResult.value);
  }

  const embeddingResult = await generateEmbedding(input.question);

  if (embeddingResult.isLeft) {
    return left(embeddingResult.value);
  }

  const queryEmbedding = embeddingResult.value;
  const topK = input.maxContextChunks || MAX_CONTEXT_CHUNKS;

  const chunksResult = await findSimilarChunks(
    input.documentId,
    queryEmbedding,
    topK
  );

  if (chunksResult.isLeft) {
    return left(chunksResult.value);
  }

  const sources = chunksResult.value;

  if (sources.length === 0) {
    return left('No relevant content found in document');
  }

  const prompt = buildPrompt(input.question, sources);
  const answerResult = await queryLLM(prompt);

  if (answerResult.isLeft) {
    return left(answerResult.value);
  }

  return right({
    answer: answerResult.value,
    sources,
    model: LLM_MODEL,
  });
}
