import OpenAI from 'openai';
import * as dotenv from 'dotenv';

dotenv.config();

let openaiInstance: OpenAI | null = null;

function getOpenAI() {
  if (!openaiInstance) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('Missing OPENAI_API_KEY environment variable');
    }

    openaiInstance = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  return openaiInstance;
}

export const openai = new Proxy({} as OpenAI, {
  get: (_target, prop) => {
    const instance = getOpenAI();
    return instance[prop as keyof typeof instance];
  },
});

export const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'text-embedding-3-small';
export const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4-turbo-preview';
export const EMBEDDING_DIMENSIONS = 1536;
export const MAX_CONTEXT_CHUNKS = parseInt(process.env.MAX_CONTEXT_CHUNKS || '5', 10);
