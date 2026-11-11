import { describe, it, expect } from 'vitest';
import { LibreOfficeConverter } from '../converters/libreoffice-converter';

describe('LibreOfficeConverter Engine Tests', () => {
  it('returns graceful error when input file does not exist', async () => {
    const converter = new LibreOfficeConverter();
    const result = await converter.convertToPdf({
      inputFilePath: '/nonexistent/file.docx',
      outputDir: './tmp/output',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('does not exist');
  });

  it('correctly reports failure when LibreOffice binary is missing', async () => {
    const converter = new LibreOfficeConverter('nonexistent-binary-path-xyz');
    const result = await converter.convertToPdf({
      inputFilePath: './package.json',
      outputDir: './tmp/output',
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
