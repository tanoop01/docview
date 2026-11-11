import { Job } from 'bullmq';
import path from 'path';
import { LibreOfficeConverter } from '../converters/libreoffice-converter';

export interface OfficeConversionJobData {
  jobId: string;
  inputFilePath: string;
  filename: string;
  outputDir?: string;
  ttlMinutes?: number;
}

export interface OfficeConversionJobResult {
  jobId: string;
  success: boolean;
  pdfPath?: string;
  error?: string;
  durationMs: number;
}

export class ConversionProcessor {
  private converter: LibreOfficeConverter;

  constructor() {
    this.converter = new LibreOfficeConverter();
  }

  public async process(job: Job<OfficeConversionJobData>): Promise<OfficeConversionJobResult> {
    const { jobId, inputFilePath, filename, outputDir } = job.data;
    const targetDir = outputDir || path.dirname(inputFilePath);

    await job.updateProgress(10);

    const result = await this.converter.convertToPdf({
      inputFilePath,
      outputDir: targetDir,
    });

    await job.updateProgress(90);

    if (result.success && result.outputPdfPath) {
      // Schedule auto-cleanup of input and output files after 15 minutes
      this.converter.scheduleCleanup(inputFilePath);
      this.converter.scheduleCleanup(result.outputPdfPath);

      await job.updateProgress(100);

      return {
        jobId,
        success: true,
        pdfPath: result.outputPdfPath,
        durationMs: result.durationMs,
      };
    } else {
      throw new Error(result.error || 'Conversion failed');
    }
  }
}
