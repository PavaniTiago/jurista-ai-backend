export type DocumentStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Document {
  id: string;
  userId: string;
  filename: string;
  storagePath: string;
  status: DocumentStatus;
  fileSize: number;
  mimeType: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  content: string;
  chunkIndex: number;
  metadata: ChunkMetadata;
  createdAt: Date;
}

export interface ChunkMetadata {
  pageNumber?: number;
  sectionTitle?: string;
  characterStart?: number;
  characterEnd?: number;
  tokenCount?: number;
}

export interface DocumentEmbedding {
  id: string;
  chunkId: string;
  embedding: number[];
  createdAt: Date;
}

export interface UploadDocumentRequest {
  file: File;
}

export interface UploadDocumentResponse {
  documentId: string;
  filename: string;
  status: DocumentStatus;
  message: string;
}

export interface QueryRequest {
  documentId: string;
  question: string;
  maxContextChunks?: number;
}

export interface QueryResponse {
  answer: string;
  sources: SourceChunk[];
  model: string;
  confidence?: number;
}

export interface SourceChunk {
  content: string;
  chunkIndex: number;
  similarity: number;
  metadata: ChunkMetadata;
}

export interface DocumentListResponse {
  documents: Document[];
  total: number;
}

export interface DocumentDetailResponse {
  document: Document;
  chunksCount: number;
  embeddingsCount: number;
}

export interface ChunkingOptions {
  chunkSize: number;
  chunkOverlap: number;
  preserveParagraphs: boolean;
}

export interface EmbeddingOptions {
  model: string;
  batchSize?: number;
}

export interface RAGSearchOptions {
  topK: number;
  minSimilarity?: number;
}

export interface LLMPromptContext {
  chunks: SourceChunk[];
  question: string;
}

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(401, message);
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(403, message);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(400, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, message);
  }
}

export interface EnvVars {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  DATABASE_URL: string;
  OPENAI_API_KEY: string;
  PORT: string;
  NODE_ENV: string;
  MAX_FILE_SIZE: string;
  ALLOWED_FILE_TYPES: string;
  CHUNK_SIZE: string;
  CHUNK_OVERLAP: string;
  EMBEDDING_MODEL: string;
  LLM_MODEL: string;
  MAX_CONTEXT_CHUNKS: string;
}
