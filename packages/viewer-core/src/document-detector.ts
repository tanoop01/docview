import { SupportedFormat } from './types';

/**
 * Detect document format safely by checking magic bytes (signatures), mime type, and filename
 */
export function detectDocumentFormat(
  bytes?: Uint8Array | ArrayBuffer | null,
  filename?: string,
  mimeType?: string
): SupportedFormat {
  // 1. Magic bytes check (most authoritative)
  if (bytes) {
    const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (uint8.length >= 4) {
      // PDF: %PDF (0x25 0x50 0x44 0x46)
      if (uint8[0] === 0x25 && uint8[1] === 0x50 && uint8[2] === 0x44 && uint8[3] === 0x46) {
        return 'pdf';
      }
      // PNG: \x89PNG (0x89 0x50 0x4E 0x47)
      if (uint8[0] === 0x89 && uint8[1] === 0x50 && uint8[2] === 0x4e && uint8[3] === 0x47) {
        return 'png';
      }
      // JPEG: 0xFF 0xD8 0xFF
      if (uint8[0] === 0xff && uint8[1] === 0xd8 && uint8[2] === 0xff) {
        return 'jpg';
      }
      // WEBP: RIFF....WEBP
      if (
        uint8.length >= 12 &&
        uint8[0] === 0x52 && uint8[1] === 0x49 && uint8[2] === 0x46 && uint8[3] === 0x46 &&
        uint8[8] === 0x57 && uint8[9] === 0x45 && uint8[10] === 0x42 && uint8[11] === 0x50
      ) {
        return 'webp';
      }
      // ZIP / Office OpenXML (DOCX, PPTX, XLSX): PK.. (0x50 0x4B 0x03 0x04)
      if (uint8[0] === 0x50 && uint8[1] === 0x4b) {
        return 'office';
      }
      // Legacy Office OLE (DOC, PPT, XLS): 0xD0 0xCF 0x11 0xE0
      if (uint8[0] === 0xd0 && uint8[1] === 0xcf && uint8[2] === 0x11 && uint8[3] === 0xe0) {
        return 'office';
      }
    }
  }

  // 2. MIME type check
  if (mimeType) {
    const lowerMime = mimeType.toLowerCase();
    if (lowerMime.includes('application/pdf')) return 'pdf';
    if (lowerMime.includes('image/png')) return 'png';
    if (lowerMime.includes('image/jpeg')) return 'jpg';
    if (lowerMime.includes('image/webp')) return 'webp';
    if (lowerMime.includes('text/plain')) return 'txt';
    if (
      lowerMime.includes('word') ||
      lowerMime.includes('sheet') ||
      lowerMime.includes('presentation') ||
      lowerMime.includes('officedocument') ||
      lowerMime.includes('ms-excel') ||
      lowerMime.includes('ms-powerpoint')
    ) {
      return 'office';
    }
  }

  // 3. Filename extension fallback
  if (filename) {
    const clean = filename.toLowerCase().split('?')[0].split('#')[0];
    if (clean.endsWith('.pdf')) return 'pdf';
    if (clean.endsWith('.png')) return 'png';
    if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'jpg';
    if (clean.endsWith('.webp')) return 'webp';
    if (clean.endsWith('.txt')) return 'txt';
    if (
      clean.endsWith('.doc') ||
      clean.endsWith('.docx') ||
      clean.endsWith('.ppt') ||
      clean.endsWith('.pptx') ||
      clean.endsWith('.xls') ||
      clean.endsWith('.xlsx')
    ) {
      return 'office';
    }
  }

  return 'pdf'; // Default fallback assumption for viewer
}

