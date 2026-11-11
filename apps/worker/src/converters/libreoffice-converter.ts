import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

export interface ConversionOptions {
  inputFilePath: string;
  outputDir: string;
  timeoutMs?: number;
  libreOfficeBinary?: string;
}

export interface ConversionResult {
  success: boolean;
  outputPdfPath?: string;
  error?: string;
  durationMs: number;
}

export class LibreOfficeConverter {
  private libreOfficeBinary: string;
  private defaultTimeoutMs: number;

  constructor(binaryPath = process.env.LIBREOFFICE_PATH || 'libreoffice', timeoutMs = 60000) {
    this.libreOfficeBinary = binaryPath;
    this.defaultTimeoutMs = timeoutMs;
  }

  public async convertToPdf(options: ConversionOptions): Promise<ConversionResult> {
    const startTime = Date.now();
    const { inputFilePath, outputDir } = options;
    const timeoutMs = options.timeoutMs || this.defaultTimeoutMs;
    const binary = options.libreOfficeBinary || this.libreOfficeBinary;

    if (!fs.existsSync(inputFilePath)) {
      return {
        success: false,
        error: `Input file does not exist: ${inputFilePath}`,
        durationMs: Date.now() - startTime,
      };
    }

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const inputBasename = path.basename(inputFilePath, path.extname(inputFilePath));
    const expectedPdfPath = path.join(outputDir, `${inputBasename}.pdf`);

    return new Promise<ConversionResult>((resolve) => {
      const args = [
        '--headless',
        '--invisible',
        '--nologo',
        '--nodefault',
        '--nofirststartwizard',
        '--convert-to',
        'pdf',
        '--outdir',
        outputDir,
        inputFilePath,
      ];

      const child = spawn(binary, args);

      let stderrOutput = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill('SIGKILL');
        } catch {
          // Process already dead
        }
        resolve({
          success: false,
          error: `Conversion timed out after ${timeoutMs}ms`,
          durationMs: Date.now() - startTime,
        });
      }, timeoutMs);

      child.stderr?.on('data', (chunk) => {
        stderrOutput += chunk.toString();
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        if (!timedOut) {
          resolve({
            success: false,
            error: `Failed to spawn LibreOffice binary (${binary}): ${err.message}`,
            durationMs: Date.now() - startTime,
          });
        }
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        if (timedOut) return;

        if (code === 0 && fs.existsSync(expectedPdfPath)) {
          resolve({
            success: true,
            outputPdfPath: expectedPdfPath,
            durationMs: Date.now() - startTime,
          });
        } else {
          resolve({
            success: false,
            error: `LibreOffice exited with code ${code}. Stderr: ${stderrOutput || 'none'}`,
            durationMs: Date.now() - startTime,
          });
        }
      });
    });
  }

  public scheduleCleanup(filePath: string, delayMs = 900000): void {
    // 15-minute cleanup default
    setTimeout(() => {
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch {
        // Ignore cleanup deletion failures
      }
    }, delayMs);
  }
}
