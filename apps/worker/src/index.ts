import { Worker } from 'bullmq';
import dotenv from 'dotenv';
import { ConversionProcessor, OfficeConversionJobData } from './processors/conversion-processor';

dotenv.config();

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
const redisPassword = process.env.REDIS_PASSWORD || undefined;

const connection = {
  host: redisHost,
  port: redisPort,
  password: redisPassword,
};

const processor = new ConversionProcessor();

console.log(`[DocView Worker] Starting BullMQ Conversion Worker connecting to Redis at ${redisHost}:${redisPort}...`);

const worker = new Worker<OfficeConversionJobData>(
  'docview-conversions',
  async (job) => {
    console.log(`[DocView Worker] Processing job ${job.id} for document: ${job.data.filename}`);
    return processor.process(job);
  },
  {
    connection,
    concurrency: 3, // Safe concurrent conversion limit per container
    limiter: {
      max: 10,
      duration: 1000,
    },
  }
);

worker.on('completed', (job) => {
  console.log(`[DocView Worker] Job ${job.id} completed successfully.`);
});

worker.on('failed', (job, err) => {
  console.error(`[DocView Worker] Job ${job?.id} failed:`, err.message);
});

const shutdown = async () => {
  console.log('[DocView Worker] Gracefully closing worker...');
  await worker.close();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
