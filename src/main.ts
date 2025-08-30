import { Actor } from 'apify';
import { PlaywrightCrawler, Dataset } from 'crawlee';
import { logger, logAuthentication, logError } from './lib/logger.js';
import { SessionManager } from './lib/auth.js';
import { scrapeProfileMeta, hasActivityAccess } from './routes/profile.js';
import { scrapeActivity, checkActivityTypeAvailability } from './routes/activity.js';
import { exportToExcel, exportToCSV, addSummarySheet } from './lib/exporter.js';
import { InputSchema, InputType, LinkedInItem, CrawlerContext, ItemType, AuthenticationError, RateLimitError, LinkedInCookie } from './types/index.js';
import { isValidLinkedInProfileUrl, applyRateLimit } from './lib/utils.js';
import { CookieAuthManager, validateLinkedInCookies } from './lib/cookies.js';

/**
 * Main scraper entry point
 */
async function main(): Promise<void> {
  await Actor.init();

  try {
    // Get and validate input
    const input = await getInput();
    logger.info('LinkedIn scraper started', {
      profileCount: input.startUrls.length,
      includeTypes: input.includeTypes,
      maxItems: input.maxItems,
    });

    // Parse cookies if provided
    let cookies: LinkedInCookie[] | undefined;
    if (input.cookies || input.cookiesJson) {
      cookies = CookieAuthManager.parseCookies({
        cookies: input.cookies,
        cookiesJson: input.cookiesJson,
      });
    }

    // Initialize session manager with cookies if available
    const sessionManager = new SessionManager(cookies, input.userAgent);

    // Initialize crawler
    const crawler = await initializeCrawler(input, sessionManager);

    // Add profile URLs to request queue
    await enqueueProfileUrls(crawler, input.startUrls);

    // Start crawling
    await crawler.run();

    // Export results
    await exportResults(input);

    logger.info('LinkedIn scraper completed successfully');

  } catch (error) {
    logError(error as Error, { context: 'main_execution' });
    throw error;

  } finally {
    await Actor.exit();
  }
}

/**
 * Get and validate input parameters
 */
async function getInput(): Promise<InputType> {
  const rawInput = await Actor.getInput() ?? {};
  
  try {
    const input = InputSchema.parse(rawInput);
    
    // Validate profile URLs
    for (const url of input.startUrls) {
      if (!isValidLinkedInProfileUrl(url)) {
        throw new Error(`Invalid LinkedIn profile URL: ${url}`);
      }
    }

    // If cookies provided, validate them
    if (input.cookies || input.cookiesJson) {
      const cookies = CookieAuthManager.parseCookies({
        cookies: input.cookies,
        cookiesJson: input.cookiesJson,
      });

      const validation = validateLinkedInCookies(cookies);
      
      if (!validation.valid) {
        logger.error('Cookie validation failed', {
          errors: validation.errors,
          warnings: validation.warnings,
        });
        throw new Error(`Invalid LinkedIn cookies: ${validation.errors.join(', ')}`);
      }

      if (validation.warnings.length > 0) {
        logger.warn('Cookie validation warnings', {
          warnings: validation.warnings,
        });
      }

      logger.info('LinkedIn cookies validated successfully', {
        cookieCount: cookies.length,
        warnings: validation.warnings.length,
      });
    }

    return input;

  } catch (error) {
    logger.error('Input validation failed', {
      error: (error as Error).message,
      input: rawInput,
    });
    throw new Error(`Invalid input configuration: ${(error as Error).message}`);
  }
}

/**
 * Initialize Playwright crawler with session management
 */
async function initializeCrawler(
  input: InputType,
  sessionManager: SessionManager
): Promise<PlaywrightCrawler> {
  // Prepare cookies if provided
  let cookies: LinkedInCookie[] | undefined;
  if (input.cookies || input.cookiesJson) {
    cookies = CookieAuthManager.parseCookies({
      cookies: input.cookies,
      cookiesJson: input.cookiesJson,
    });
  }
  const crawler = new PlaywrightCrawler({
    // Browser configuration
    headless: false, // Set to false for initial authentication
    launchContext: {
      launchOptions: {
        slowMo: 100,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
        ],
      },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1366, height: 768 },
    },

    // Session configuration
    useSessionPool: true,
    sessionPoolOptions: {
      maxPoolSize: 1, // Single authenticated session
      sessionOptions: {
        maxUsageCount: 999999,
        maxErrorScore: 100,
        maxAgeSecs: 86400, // 24 hours
      },
      persistCookiesPerSession: true,
    },

    // Performance settings
    maxRequestsPerCrawl: input.maxItems * input.startUrls.length * 2,
    maxConcurrency: input.concurrency,
    requestHandlerTimeoutSecs: 300,

    // Main request handler
    requestHandler: async ({ page, request, session }) => {
      const { userData } = request;
      
      try {
        // Ensure authentication - supports both cookies and credentials
        await sessionManager.ensureAuthenticated(
          page,
          input.credentials?.email,
          input.credentials?.password
        );

        // Apply rate limiting
        await applyRateLimit(
          input.requestIntervalMs.min,
          input.requestIntervalMs.max,
          `${userData.label}_request`
        );

        // Route to appropriate handler
        switch (userData.label) {
          case 'PROFILE':
            await handleProfile(page, request, input, sessionManager);
            break;
          case 'ACTIVITY':
            await handleActivity(page, request, input);
            break;
          default:
            logger.warn('Unknown request label', { label: userData.label });
        }

      } catch (error) {
        await handleRequestError(error as Error, request, session, sessionManager);
      }
    },

    // Failed request handler
    failedRequestHandler: async ({ request }) => {
      logger.error('Request failed permanently', {
        url: request.url,
        userData: request.userData,
        retryCount: request.retryCount,
      });
    },

    // Error handler
    errorHandler: async ({ error, request }) => {
      logError(error, {
        url: request.url,
        userData: request.userData,
        context: 'crawler_error',
      });
    },
  });

  return crawler;
}

/**
 * Handle profile scraping
 */
async function handleProfile(
  page: any,
  request: any,
  input: InputType,
  sessionManager: SessionManager
): Promise<void> {
  const profileUrl = request.url;
  
  logger.info('Processing profile', { profileUrl });

  // Scrape profile metadata
  const profileMeta = await scrapeProfileMeta(page, profileUrl);

  // Check activity access
  const hasActivity = await hasActivityAccess(page, profileUrl);
  if (!hasActivity) {
    logger.warn('Activity access not available for profile', { profileUrl });
    if (input.failOnMissingPublicData) {
      throw new Error('Activity data not accessible');
    }
    return;
  }

  // Enqueue activity scraping for each requested type
  for (const itemType of input.includeTypes) {
    // Check if activity type is available
    const isAvailable = await checkActivityTypeAvailability(page, profileUrl, itemType);
    
    if (isAvailable) {
      await request.crawler.addRequests([{
        url: profileUrl,
        userData: {
          label: 'ACTIVITY',
          profileUrl,
          itemType,
          profileMeta,
        },
      }]);
    } else {
      logger.warn(`Activity type ${itemType} not available`, { profileUrl });
    }
  }
}

/**
 * Handle activity scraping
 */
async function handleActivity(
  page: any,
  request: any,
  input: InputType
): Promise<void> {
  const { profileUrl, itemType, profileMeta } = request.userData;
  
  logger.info('Processing activity', { 
    profileUrl, 
    itemType,
    maxItems: input.maxPerType?.[itemType as ItemType] || input.maxItems
  });

  // Scrape activity items
  const items = await scrapeActivity(
    page,
    profileUrl,
    itemType,
    profileMeta,
    {
      maxItems: input.maxPerType?.[itemType as ItemType] || input.maxItems,
      maxScrolls: input.maxScrolls,
      scrollTimeout: input.scrollTimeoutMs,
    }
  );

  // Filter by date range if specified
  const filteredItems = filterItemsByDateRange(items, input.dateRange);

  // Push items to dataset
  const dataset = await Dataset.open();
  if (filteredItems.length > 0) {
    await dataset.pushData(filteredItems);
    logger.info(`Saved ${filteredItems.length} ${itemType} items`, { profileUrl });
  }
}

/**
 * Handle request errors with retry logic
 */
async function handleRequestError(
  error: Error,
  request: any,
  session: any,
  sessionManager: SessionManager
): Promise<void> {
  if (error instanceof AuthenticationError) {
    logger.warn('Authentication error, retiring session', {
      error: error.message,
      url: request.url,
    });
    session.retire();
    sessionManager.resetSession();
    
  } else if (error instanceof RateLimitError) {
    logger.warn('Rate limit detected, marking session bad', {
      error: error.message,
      url: request.url,
    });
    session.markBad();
    
  } else {
    logger.error('Request handler error', {
      error: error.message,
      url: request.url,
      userData: request.userData,
    });
    
    if (sessionManager.shouldAbortSession()) {
      session.retire();
    }
  }

  throw error; // Re-throw to trigger crawler's retry logic
}

/**
 * Add profile URLs to crawler request queue
 */
async function enqueueProfileUrls(
  crawler: PlaywrightCrawler,
  urls: string[]
): Promise<void> {
  const requests = urls.map(url => ({
    url,
    userData: { label: 'PROFILE' },
  }));

  await crawler.addRequests(requests);
  logger.info(`Enqueued ${urls.length} profile URLs`);
}

/**
 * Filter items by date range
 */
function filterItemsByDateRange(
  items: LinkedInItem[],
  dateRange?: { from?: string; to?: string }
): LinkedInItem[] {
  if (!dateRange || (!dateRange.from && !dateRange.to)) {
    return items;
  }

  const fromDate = dateRange.from ? new Date(dateRange.from) : null;
  const toDate = dateRange.to ? new Date(dateRange.to) : null;

  return items.filter(item => {
    try {
      const itemDate = new Date(item.published_at);
      
      if (fromDate && itemDate < fromDate) return false;
      if (toDate && itemDate > toDate) return false;
      
      return true;
    } catch {
      // If date parsing fails, include the item
      return true;
    }
  });
}

/**
 * Export results to Excel and/or CSV
 */
async function exportResults(input: InputType): Promise<void> {
  const dataset = await Dataset.open();
  const data = await dataset.getData();
  const items = data.items as LinkedInItem[];

  if (items.length === 0) {
    logger.warn('No data to export');
    return;
  }

  logger.info(`Exporting ${items.length} items`);

  try {
    // Export to Excel if requested
    if (input.output.xlsx) {
      const excelPath = await exportToExcel(
        items,
        input.output.xlsxFileName,
        './storage/key_value_stores/default/'
      );
      
      await Actor.setValue('OUTPUT_EXCEL', excelPath);
      logger.info(`Excel file exported: ${excelPath}`);
    }

    // Also export to CSV as backup
    const csvPath = await exportToCSV(
      items,
      input.output.xlsxFileName.replace('.xlsx', '.csv'),
      './storage/key_value_stores/default/'
    );
    
    await Actor.setValue('OUTPUT_CSV', csvPath);

    // Store export summary
    const summary = {
      totalItems: items.length,
      profiles: [...new Set(items.map(item => item.profile_url))].length,
      itemTypes: {
        posts: items.filter(item => item.item_type === 'post').length,
        newsletters: items.filter(item => item.item_type === 'newsletter').length,
        events: items.filter(item => item.item_type === 'event').length,
      },
      exportedAt: new Date().toISOString(),
      files: {
        excel: input.output.xlsx ? input.output.xlsxFileName : null,
        csv: input.output.xlsxFileName.replace('.xlsx', '.csv'),
      }
    };

    await Actor.setValue('EXPORT_SUMMARY', summary);
    logger.info('Export completed', summary);

  } catch (error) {
    logError(error as Error, { context: 'export' });
    throw error;
  }
}

/**
 * Initialize and run the scraper
 */
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    logger.error('Scraper failed', { error: error.message });
    process.exit(1);
  });
}

export { main };