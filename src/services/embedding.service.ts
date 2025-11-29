import { openai, EMBEDDING_MODEL } from '../config/openai';
import { pgClient } from '../config/database';
import { Result, left, right } from '../utils/result';

export interface EmbeddingResult {
  chunkId: string;
  embedding: number[];
}

export async function generateEmbedding(
  text: string
): Promise<Result<string, number[]>> {
  try {
    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: text,
    });

    return right(response.data[0].embedding);
  } catch (error) {
    return left(
      `Failed to generate embedding: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function generateEmbeddingsBatch(
  texts: string[],
  batchSize: number = 100
): Promise<Result<string, number[][]>> {
  const embeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    try {
      const response = await openai.embeddings.create({
        model: EMBEDDING_MODEL,
        input: batch,
      });

      const batchEmbeddings = response.data.map((item) => item.embedding);
      embeddings.push(...batchEmbeddings);

      if (i + batchSize < texts.length) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    } catch (error) {
      return left(
        `Failed to generate embeddings for batch ${i / batchSize}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  return right(embeddings);
}

export async function storeEmbeddings(
  chunkIds: string[],
  embeddings: number[][]
): Promise<Result<string, EmbeddingResult[]>> {
  if (chunkIds.length !== embeddings.length) {
    return left('Number of chunk IDs must match number of embeddings');
  }

  if (embeddings.length === 0) {
    return left('No embeddings to store');
  }

  const dimensions = embeddings[0].length;

  if (!dimensions || dimensions === 0) {
    return left('Invalid embedding dimensions');
  }

  try {
    const results: EmbeddingResult[] = [];
    
    for (let i = 0; i < chunkIds.length; i++) {
      const embedding = embeddings[i];
      
      if (embedding.length !== dimensions) {
        return left(`Embedding at index ${i} has ${embedding.length} dimensions, expected ${dimensions}`);
      }
      
      const embeddingString = `[${embedding.join(',')}]`;
      
      const query = `INSERT INTO document_embeddings (chunk_id, embedding)
        VALUES ($1, $2::vector(${dimensions}))
        RETURNING id, chunk_id`;
      
      const [inserted] = await pgClient.unsafe(query, [chunkIds[i], embeddingString]);

      results.push({
        chunkId: inserted.chunk_id,
        embedding: embedding,
      });
    }

    return right(results);
  } catch (error) {
    return left(
      `Failed to store embeddings: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function processChunkEmbeddings(
  chunks: Array<{ id: string; content: string }>
): Promise<Result<string, EmbeddingResult[]>> {
  const texts = chunks.map((chunk) => chunk.content);
  const chunkIds = chunks.map((chunk) => chunk.id);

  const embeddingsResult = await generateEmbeddingsBatch(texts);

  if (embeddingsResult.isLeft) {
    return left(embeddingsResult.value);
  }

  const storeResult = await storeEmbeddings(chunkIds, embeddingsResult.value);

  return storeResult;
}
