import { describe, expect, test } from 'bun:test';

describe('Document Upload Integration', () => {
  describe('File validation', () => {
    test('should validate file size correctly', async () => {
      const { validateFileSize } = await import('../../src/utils/pdf-extractor');
      const result = validateFileSize(5 * 1024 * 1024, 10 * 1024 * 1024);

      expect(result.isRight).toBe(true);
    });

    test('should reject files that are too large', async () => {
      const { validateFileSize } = await import('../../src/utils/pdf-extractor');
      const result = validateFileSize(15 * 1024 * 1024, 10 * 1024 * 1024);

      expect(result.isLeft).toBe(true);
      if (result.isLeft) {
        expect(result.value).toContain('exceeds maximum allowed size');
      }
    });

    test('should validate allowed file types', async () => {
      const { validateFileType } = await import('../../src/utils/pdf-extractor');
      const result = validateFileType('application/pdf', ['application/pdf', 'text/plain']);

      expect(result.isRight).toBe(true);
    });

    test('should reject disallowed file types', async () => {
      const { validateFileType } = await import('../../src/utils/pdf-extractor');
      const result = validateFileType('image/png', ['application/pdf', 'text/plain']);

      expect(result.isLeft).toBe(true);
      if (result.isLeft) {
        expect(result.value).toContain('not allowed');
      }
    });
  });

  describe('Text extraction', () => {
    test('should extract text from plain text file', async () => {
      const { extractTextFromFile } = await import('../../src/utils/pdf-extractor');
      const textContent = 'This is a test document for the Jurista AI system.';
      const buffer = Buffer.from(textContent, 'utf-8');

      const result = await extractTextFromFile(buffer, 'text/plain');

      expect(result.isRight).toBe(true);
      if (result.isRight) {
        expect(result.value.text).toBe(textContent);
      }
    });

    test('should reject unsupported file types', async () => {
      const { extractTextFromFile } = await import('../../src/utils/pdf-extractor');
      const buffer = Buffer.from('test', 'utf-8');

      const result = await extractTextFromFile(buffer, 'image/png');

      expect(result.isLeft).toBe(true);
      if (result.isLeft) {
        expect(result.value).toContain('Unsupported file type');
      }
    });
  });
});
