import { Configuration } from 'crawlee';

const config = new Configuration({
  // Basic crawler configuration
  defaultDatasetId: 'linkedin-data',
  defaultKeyValueStoreId: 'linkedin-store',
  defaultRequestQueueId: 'linkedin-queue',
  
  // Memory and performance settings
  memoryMbytes: 4096,
  
  // Session management for LinkedIn authentication
  sessionPoolOptions: {
    maxPoolSize: 1, // Single authenticated session
    sessionOptions: {
      maxUsageCount: 999999,
      maxErrorScore: 100,
      maxAgeSecs: 86400, // 24 hours
    },
    persistCookiesPerSession: true,
  },
  
  // Request handling
  requestHandlerTimeoutSecs: 300,
  requestHandlerOptions: {
    maxRequestsPerCrawl: 10000,
  },
  
  // Browser settings for LinkedIn
  launchContext: {
    launchOptions: {
      headless: false, // Set to false for initial authentication
      devtools: false,
      slowMo: 100, // Slow down for human-like behavior
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--disable-features=VizDisplayCompositor',
      ],
    },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1366, height: 768 },
    locale: 'en-US',
    timezoneId: 'America/New_York',
  },
  
  // Logging configuration
  logLevel: 'INFO',
  
  // Storage options
  storageClientOptions: {
    localDataDirectory: './storage',
  },
});

export default config;