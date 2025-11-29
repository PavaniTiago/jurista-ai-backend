import { Result, left, right } from './result';

export interface ExtractedText {
  text: string;
  totalPages: number;
  metadata: {
    title?: string;
    author?: string;
    subject?: string;
    creator?: string;
  };
}

export async function extractTextFromPDF(
  fileBuffer: Buffer
): Promise<Result<string, ExtractedText>> {
  try {
    const { PDFParse } = require('pdf-parse');
    const pdfParser = new PDFParse({ data: fileBuffer });
    const textResult = await pdfParser.getText();
    const infoResult = await pdfParser.getInfo();

    await pdfParser.destroy();

    return right({
      text: textResult.text,
      totalPages: textResult.total,
      metadata: {
        title: infoResult.info?.Title,
        author: infoResult.info?.Author,
        subject: infoResult.info?.Subject,
        creator: infoResult.info?.Creator,
      },
    });
  } catch (error) {
    return left(
      `Failed to extract text from PDF: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function extractTextFromFile(
  fileBuffer: Buffer,
  mimeType: string
): Promise<Result<string, { text: string; metadata?: Record<string, any> }>> {
  if (mimeType === 'application/pdf') {
    const result = await extractTextFromPDF(fileBuffer);

    if (result.isLeft) {
      return left(result.value);
    }

    return right({
      text: result.value.text,
      metadata: {
        totalPages: result.value.totalPages,
        ...result.value.metadata,
      },
    });
  }

  if (mimeType === 'text/plain') {
    return right({
      text: fileBuffer.toString('utf-8'),
      metadata: {},
    });
  }

  return left(`Unsupported file type: ${mimeType}`);
}

export function validateFileSize(
  fileSize: number,
  maxSize: number
): Result<string, boolean> {
  if (fileSize > maxSize) {
    return left(
      `File size (${(fileSize / 1024 / 1024).toFixed(2)} MB) exceeds maximum allowed size (${(maxSize / 1024 / 1024).toFixed(2)} MB)`
    );
  }

  return right(true);
}

export function validateFileType(
  mimeType: string,
  allowedTypes: string[]
): Result<string, boolean> {
  if (!allowedTypes.includes(mimeType)) {
    return left(
      `File type ${mimeType} is not allowed. Allowed types: ${allowedTypes.join(', ')}`
    );
  }

  return right(true);
}
