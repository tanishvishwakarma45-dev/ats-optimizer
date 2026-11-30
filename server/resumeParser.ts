import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

const MAX_EXTRACTED_CHARS = 38000;

const PDF_MIME = 'application/pdf';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function isPdfBuffer(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isZipDocxBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

function normalizeResumeText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

export async function parseResumeBuffer(
  buffer: Buffer,
  mimeType: string,
  originalName: string,
): Promise<{ fileType: 'pdf' | 'docx'; extractedText: string }> {
  const lowerName = originalName.toLowerCase();

  if (mimeType === PDF_MIME || (lowerName.endsWith('.pdf') && isPdfBuffer(buffer))) {
    if (!isPdfBuffer(buffer)) {
      throw new Error('Invalid PDF signature. Please upload a valid PDF file.');
    }
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const cleaned = normalizeResumeText(result.text ?? '');
      if (cleaned.length < 20) {
        throw new Error(
          'Could not extract readable text from this PDF. If it is a scanned image PDF, please paste your resume text directly.',
        );
      }
      return { fileType: 'pdf', extractedText: cleaned };
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (mimeType === DOCX_MIME || (lowerName.endsWith('.docx') && isZipDocxBuffer(buffer))) {
    if (!isZipDocxBuffer(buffer)) {
      throw new Error('Invalid DOCX signature. Please upload a valid .docx file.');
    }
    const result = await mammoth.extractRawText({ buffer });
    const cleaned = normalizeResumeText(result.value ?? '');
    if (cleaned.length < 20) {
      throw new Error('Could not extract readable text from this DOCX file.');
    }
    return { fileType: 'docx', extractedText: cleaned };
  }

  throw new Error('Unsupported file format. Only PDF and DOCX resumes up to 5 MB are accepted.');
}
