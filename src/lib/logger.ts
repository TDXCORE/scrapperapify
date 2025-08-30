import winston from 'winston';

const { combine, timestamp, printf, colorize, errors } = winston.format;

// Custom format for structured logging (matching reference actor)
const logFormat = printf(({ level, message, timestamp, stack, ...metadata }) => {
  // Match the reference format: "2025-08-30T15:13:44.605Z INFO  Scraped 10 posts"
  let msg = `${timestamp} ${level.toUpperCase().padEnd(5)} ${message}`;
  
  // Add stack trace for errors
  if (stack) {
    msg += `\n${stack}`;
  }
  
  // Don't add metadata for simple info logs to match reference format
  if (level !== 'info' && Object.keys(metadata).length > 0) {
    msg += `\n${JSON.stringify(metadata, null, 2)}`;
  }
  
  return msg;
});

// Create logger instance
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    logFormat
  ),
  defaultMeta: { service: 'linkedin-scraper' },
  transports: [
    // Console transport with colors (matching reference format)
    new winston.transports.Console({
      format: combine(
        timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }), // ISO format like reference
        logFormat
      ),
    }),
    
    // File transport for all logs
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 10485760, // 10MB
      maxFiles: 5,
    }),
    
    // File transport for errors only
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: 10485760, // 10MB
      maxFiles: 5,
    }),
  ],
});

// Helper functions for structured logging
export const logProfile = (profileUrl: string, data: any) => {
  logger.info('Profile extracted', {
    profileUrl,
    data,
    type: 'profile_extraction',
  });
};

export const logItem = (itemType: string, itemUrl: string, data: any) => {
  logger.info('Item extracted', {
    itemType,
    itemUrl,
    data,
    type: 'item_extraction',
  });
};

export const logSession = (action: string, details: any) => {
  logger.info(`Session ${action}`, {
    ...details,
    type: 'session_management',
  });
};

export const logError = (error: Error, context?: any) => {
  logger.error('Scraping error occurred', {
    error: error.message,
    stack: error.stack,
    context,
    type: 'scraping_error',
  });
};

export const logRateLimit = (delay: number, reason: string) => {
  logger.warn('Rate limiting applied', {
    delay,
    reason,
    type: 'rate_limit',
  });
};

export const logAuthentication = (success: boolean, details?: any) => {
  logger.info(`Authentication ${success ? 'successful' : 'failed'}`, {
    success,
    ...details,
    type: 'authentication',
  });
};

// Create logs directory if it doesn't exist
import { mkdirSync } from 'fs';
try {
  mkdirSync('logs', { recursive: true });
} catch (error) {
  // Directory might already exist
}

// Specific logging functions to match reference actor format
export const logScrapedPosts = (count: number) => {
  logger.info(`Scraped ${count} posts`);
};

export const logWaitTime = (minSeconds: number, maxSeconds: number) => {
  logger.info(`Waiting ${minSeconds}-${maxSeconds} seconds`);
};

export const logScrapingFrom = (profileUrl: string) => {
  logger.info(`Scraping posts from ${profileUrl}`);
};

export const logChunkedProgress = (current: number, total: number) => {
  logger.info(`Progress: ${current}/${total} posts scraped`);
};

export const logTargetReached = (count: number) => {
  logger.info(`Target of ${count} posts reached`);
};

export default logger;