# Jurista AI Backend

A RAG-based legal AI backend service for analyzing contracts and legal documents built with Bun, Hono, Supabase, and OpenAI.

## Features

- **Document Processing**: Upload and process PDF/text legal documents
- **Semantic Chunking**: Intelligent text chunking that preserves paragraph and section boundaries
- **Vector Embeddings**: Generate and store embeddings using OpenAI's text-embedding-3-small
- **RAG Query System**: Ask questions about uploaded documents with context-aware responses
- **Supabase Integration**: Authentication, storage, and pgvector for vector search
- **Clean Architecture**: Left-right pattern for error handling, no comments, clean code principles

## Tech Stack

- **Runtime**: Bun
- **Framework**: Hono
- **Database**: Supabase (PostgreSQL + pgvector)
- **ORM**: Drizzle ORM
- **LLM**: OpenAI GPT-4
- **Embeddings**: OpenAI text-embedding-3-small
- **Authentication**: Supabase Auth
- **Storage**: Supabase Storage

## Prerequisites

- Bun >= 1.0
- Supabase account and project
- OpenAI API key

## Setup Instructions

### 1. Install Dependencies

```bash
bun install
```

### 2. Environment Configuration

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

Required environment variables:

```env
# Supabase
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
DATABASE_URL=postgresql://postgres:[password]@[host]:[port]/[database]

# OpenAI
OPENAI_API_KEY=your_openai_api_key

# Application
PORT=3000
NODE_ENV=development
```

### 3. Supabase Setup

#### Enable pgvector Extension

In your Supabase SQL editor, run:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

#### Create Storage Bucket

In Supabase Dashboard > Storage:

1. Create a new bucket named `documents`
2. Set appropriate access policies for authenticated users

### 4. Database Migration

Generate and run migrations:

```bash
# Generate migration files from schema
bun run db:generate

# Push schema to database
bun run db:push
```

### 5. Run Development Server

```bash
bun run dev
```

The server will start at http://localhost:3000

## API Endpoints

### Health Check

```http
GET /health
```

Returns server health status.

### Document Management

#### Upload Document

```http
POST /api/documents
Authorization: Bearer <token>
Content-Type: multipart/form-data

file: <pdf or txt file>
```

Uploads and processes a document, generating embeddings.

#### List Documents

```http
GET /api/documents
Authorization: Bearer <token>
```

Returns all documents for the authenticated user.

#### Get Document Details

```http
GET /api/documents/:id
Authorization: Bearer <token>
```

Returns details for a specific document.

#### Delete Document

```http
DELETE /api/documents/:id
Authorization: Bearer <token>
```

Deletes a document and its associated data.

### Query Documents

#### Ask Question

```http
POST /api/query
Authorization: Bearer <token>
Content-Type: application/json

{
  "documentId": "uuid",
  "question": "What are the termination clauses?",
  "maxContextChunks": 5
}
```

Returns an AI-generated answer based on document content with source citations.

## Testing

```bash
# Run all tests
bun test

# Run tests in watch mode
bun test --watch
```

Test coverage includes:
- Unit tests for chunking logic
- Integration tests for document upload
- E2E tests for RAG query flow

## Database Scripts

```bash
# Generate migrations
bun run db:generate

# Run migrations
bun run db:migrate

# Push schema changes
bun run db:push

# Open Drizzle Studio
bun run db:studio
```

## Project Structure

```
src/
├── config/          # Configuration (Supabase, OpenAI, Database)
├── db/              # Database schema and migrations
├── middleware/      # Auth and error handling middleware
├── routes/          # API route handlers
├── services/        # Business logic (Document, Embedding, RAG)
├── utils/           # Utilities (Chunking, PDF extraction, Result type)
├── types/           # TypeScript type definitions
└── index.ts         # Main application entry point

tests/
├── unit/            # Unit tests
├── integration/     # Integration tests
└── e2e/             # End-to-end tests
```

## Architecture Patterns

### Left-Right Pattern

This project uses the functional programming Either/Result pattern for error handling:

- **Left**: Represents errors (string messages)
- **Right**: Represents successful values

Example:

```typescript
const result = await processDocument(input);

if (result.isLeft) {
  return c.json({ error: result.value }, 400);
}

return c.json({ data: result.value }, 200);
```

### Clean Code Principles

- No comments in code (self-documenting code)
- Clean architecture with separation of concerns
- Result types instead of throwing exceptions
- Explicit error handling

## RAG Pipeline

1. **Document Upload**: User uploads PDF/text document
2. **Text Extraction**: Extract text from document
3. **Semantic Chunking**: Break text into meaningful chunks
4. **Embedding Generation**: Generate vector embeddings using OpenAI
5. **Storage**: Store chunks and embeddings in pgvector
6. **Query**: User asks question about document
7. **Vector Search**: Find most similar chunks using cosine similarity
8. **LLM Generation**: Generate answer using GPT-4 with retrieved context

## License

MIT

## Contributing

Contributions are welcome! Please ensure all tests pass before submitting a PR.
