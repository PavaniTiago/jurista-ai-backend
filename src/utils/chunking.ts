import type { ChunkMetadata } from '../types';

export interface TextChunk {
  content: string;
  index: number;
  metadata: ChunkMetadata;
}

export interface ChunkingConfig {
  targetChunkSize: number;
  chunkOverlap: number;
  preserveParagraphs: boolean;
}

export function createSemanticChunks(
  text: string,
  config: ChunkingConfig
): TextChunk[] {
  const chunks: TextChunk[] = [];

  const normalizedText = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (config.preserveParagraphs) {
    const sections = splitIntoSections(normalizedText);
    let currentChunk = '';
    let currentMetadata: ChunkMetadata = {
      characterStart: 0,
      characterEnd: 0,
    };
    let charPosition = 0;

    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];

      if (
        currentChunk.length > 0 &&
        currentChunk.length + section.length > config.targetChunkSize
      ) {
        chunks.push({
          content: currentChunk.trim(),
          index: chunks.length,
          metadata: {
            ...currentMetadata,
            characterEnd: charPosition,
            tokenCount: estimateTokenCount(currentChunk),
          },
        });

        const overlapText = getOverlapText(currentChunk, config.chunkOverlap);
        currentChunk = overlapText + section;
        currentMetadata = {
          characterStart: charPosition - overlapText.length,
          characterEnd: 0,
        };
      } else {
        if (currentChunk.length === 0) {
          currentMetadata.characterStart = charPosition;
        }
        currentChunk += (currentChunk.length > 0 ? '\n\n' : '') + section;
      }

      charPosition += section.length + 2;
    }

    if (currentChunk.trim().length > 0) {
      chunks.push({
        content: currentChunk.trim(),
        index: chunks.length,
        metadata: {
          ...currentMetadata,
          characterEnd: charPosition,
          tokenCount: estimateTokenCount(currentChunk),
        },
      });
    }
  } else {
    let start = 0;
    let index = 0;

    while (start < normalizedText.length) {
      const end = Math.min(start + config.targetChunkSize, normalizedText.length);
      const chunkText = normalizedText.slice(start, end);

      chunks.push({
        content: chunkText.trim(),
        index,
        metadata: {
          characterStart: start,
          characterEnd: end,
          tokenCount: estimateTokenCount(chunkText),
        },
      });

      index++;
      start = end - config.chunkOverlap;
    }
  }

  return chunks;
}

function splitIntoSections(text: string): string[] {
  const paragraphs = text.split(/\n\n+/);
  const sections: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (trimmed.length > 0) {
      sections.push(trimmed);
    }
  }

  return sections;
}

function getOverlapText(text: string, overlapSize: number): string {
  if (overlapSize === 0 || text.length <= overlapSize) {
    return '';
  }

  const overlapText = text.slice(-overlapSize);
  const sentenceEnd = overlapText.search(/[.!?]\s/);

  if (sentenceEnd !== -1) {
    return overlapText.slice(sentenceEnd + 2).trim();
  }

  return overlapText.trim();
}

export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}

export function isLikelyHeader(text: string): boolean {
  if (text.length > 100) return false;

  const startsWithNumber = /^\d+[\.)]\s/.test(text);
  const isAllCaps = text === text.toUpperCase() && /[A-Z]/.test(text);
  const isTitleCase = /^[A-Z][a-z]*(\s[A-Z][a-z]*)*$/.test(text);
  const endsWithoutPeriod = !text.trim().endsWith('.');

  return (startsWithNumber || isAllCaps || isTitleCase) && endsWithoutPeriod;
}

export function getDefaultChunkingConfig(): ChunkingConfig {
  return {
    targetChunkSize: parseInt(process.env.CHUNK_SIZE || '1000', 10),
    chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || '200', 10),
    preserveParagraphs: true,
  };
}
