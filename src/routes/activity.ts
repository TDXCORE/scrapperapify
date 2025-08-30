import { Page } from 'playwright';
import { logger, logItem, logError } from '../lib/logger.js';
import { LinkedInItem, ProfileMeta, ItemType, ScrapingError } from '../types/index.js';
import { getSelectorsForType } from '../lib/selectors.js';
import { ChunkedLinkedInScraper } from '../lib/chunked-scraper.js';
import { 
  scrollWithDelay,
  extractWithSelectors,
  getActivityUrl,
  parseRelativeDate,
  extractHashtags,
  extractMentions,
  normalizeCaption,
  detectLanguage,
  randomDelay,
  retryWithBackoff
} from '../lib/utils.js';

/**
 * Scrape activity (posts, newsletters, events) from LinkedIn profile
 */
export async function scrapeActivity(
  page: Page,
  profileUrl: string,
  itemType: ItemType,
  profileMeta: ProfileMeta,
  options: {
    maxItems: number;
    maxScrolls: number;
    scrollTimeout: number;
  }
): Promise<LinkedInItem[]> {
  try {
    // For posts, use the chunked scraper to match reference actor behavior
    if (itemType === 'post') {
      return await scrapePostsChunked(page, profileUrl, profileMeta, options.maxItems);
    }

    // For newsletters and events, use the original method
    return await scrapeActivityOriginal(page, profileUrl, itemType, profileMeta, options);

  } catch (error) {
    const scrapingError = new ScrapingError(
      `Failed to scrape ${itemType} activity: ${(error as Error).message}`
    );
    logError(scrapingError, { profileUrl, itemType, context: 'activity_scraping' });
    throw scrapingError;
  }
}

/**
 * Scrape posts using chunked approach (matching reference actor)
 */
async function scrapePostsChunked(
  page: Page,
  profileUrl: string,
  profileMeta: ProfileMeta,
  maxItems: number
): Promise<LinkedInItem[]> {
  logger.info('Using chunked scraping for posts (reference actor behavior)');
  
  const chunkedScraper = new ChunkedLinkedInScraper(page, profileMeta);
  const posts = await chunkedScraper.scrapePostsInChunks(profileUrl, maxItems);
  
  logger.info(`Chunked scraping completed: ${posts.length} posts extracted`);
  return posts;
}

/**
 * Original scraping method for newsletters and events
 */
async function scrapeActivityOriginal(
  page: Page,
  profileUrl: string,
  itemType: ItemType,
  profileMeta: ProfileMeta,
  options: {
    maxItems: number;
    maxScrolls: number;
    scrollTimeout: number;
  }
): Promise<LinkedInItem[]> {
  logger.info(`Scraping ${itemType} activity (original method)`, {
    profileUrl,
    maxItems: options.maxItems,
  });

  // Navigate to activity page
  const activityUrl = getActivityUrl(profileUrl, itemType);
  await page.goto(activityUrl, {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });

  await randomDelay(3000, 5000);

  // Wait for activity content
  await waitForActivityContent(page);

  // Scroll and collect activity cards
  const cardCount = await scrollAndCollectCards(page, options);
  
  if (cardCount === 0) {
    logger.warn(`No ${itemType} cards found`, { profileUrl });
    return [];
  }

  // Extract items from cards
  const items = await extractActivityItems(page, itemType, profileMeta, options.maxItems);

  logger.info(`Successfully scraped ${items.length} ${itemType} items`, {
    profileUrl,
    itemCount: items.length,
  });

  return items;
}

/**
 * Wait for activity content to load
 */
async function waitForActivityContent(page: Page): Promise<void> {
  const contentSelectors = [
    '.scaffold-finite-scroll',
    '.feed-shared-update-v2',
    '.artdeco-empty-state', // Empty state if no content
    '.pv-profile-section'
  ];

  let contentFound = false;
  
  for (const selector of contentSelectors) {
    try {
      await page.waitForSelector(selector, { timeout: 15000 });
      contentFound = true;
      break;
    } catch {
      continue;
    }
  }

  if (!contentFound) {
    // Check for access restrictions
    const restrictionSelectors = [
      '.permission-error',
      '.auth-wall',
      'div[role="alert"]'
    ];

    for (const selector of restrictionSelectors) {
      if (await page.locator(selector).isVisible({ timeout: 3000 })) {
        throw new ScrapingError('Activity access restricted - content not available');
      }
    }

    throw new ScrapingError('Activity content not found - page may not have loaded correctly');
  }

  // Additional wait for dynamic content
  await randomDelay(2000, 4000);
}

/**
 * Scroll page and collect activity cards
 */
async function scrollAndCollectCards(
  page: Page,
  options: {
    maxScrolls: number;
    scrollTimeout: number;
  }
): Promise<number> {
  const itemSelector = '.feed-shared-update-v2';
  
  // Perform scrolling to load all items
  const finalCount = await scrollWithDelay(page, {
    maxScrolls: options.maxScrolls,
    scrollDelay: options.scrollTimeout,
    itemSelector: itemSelector,
    stopWhenNoNew: true
  });

  return finalCount;
}

/**
 * Extract items from activity cards
 */
async function extractActivityItems(
  page: Page,
  itemType: ItemType,
  profileMeta: ProfileMeta,
  maxItems: number
): Promise<LinkedInItem[]> {
  const selectors = getSelectorsForType(itemType);
  const items: LinkedInItem[] = [];

  // Get all activity cards
  const cardElements = page.locator('.feed-shared-update-v2');
  const cardCount = Math.min(await cardElements.count(), maxItems);

  logger.info(`Processing ${cardCount} activity cards`, { itemType });

  for (let i = 0; i < cardCount; i++) {
    try {
      const cardElement = cardElements.nth(i);
      
      // Extract item data from card with retry
      const itemData = await retryWithBackoff(
        () => extractItemFromCard(cardElement, itemType, profileMeta),
        2,
        1000
      );

      if (itemData) {
        items.push(itemData);
        logItem(itemType, itemData.item_url, {
          caption: itemData.caption.substring(0, 100) + '...',
          reactions: itemData.reaction_count,
          comments: itemData.comment_count,
        });
      }

      // Add delay between card processing
      await randomDelay(500, 1000);

    } catch (error) {
      logger.warn(`Failed to extract item ${i}`, {
        error: (error as Error).message,
        itemType,
      });
      continue;
    }
  }

  return items;
}

/**
 * Extract individual item from activity card
 */
async function extractItemFromCard(
  cardElement: any,
  itemType: ItemType,
  profileMeta: ProfileMeta
): Promise<LinkedInItem | null> {
  try {
    // Extract basic data from card
    const cardData = await extractCardBasicData(cardElement);
    
    if (!cardData.permalink) {
      logger.warn('No permalink found for card, skipping');
      return null;
    }

    // Extract additional data from permalink if available
    const permalinkData = await extractPermalinkData(cardElement.page(), cardData.permalink);

    // Combine and normalize all data
    const item: LinkedInItem = {
      ...profileMeta,
      item_type: itemType,
      item_id: extractItemId(cardData.permalink),
      item_url: cardData.permalink,
      published_at: parseRelativeDate(cardData.publishedDate),
      caption: normalizeCaption(cardData.text),
      reaction_count: parseCount(cardData.reactionCount),
      comment_count: parseCount(cardData.commentCount),
      share_count: parseCount(cardData.shareCount),
      media_types: permalinkData.mediaTypes,
      media_urls_public: permalinkData.mediaUrls,
      external_link_url: permalinkData.externalLink,
      hashtags: extractHashtags(cardData.text || ''),
      mentions: extractMentions(cardData.text || ''),
      language: detectLanguage(cardData.text || ''),
      visibility_notes: null,
    };

    return item;

  } catch (error) {
    logger.warn('Failed to extract item from card', {
      error: (error as Error).message,
    });
    return null;
  }
}

/**
 * Extract basic data from activity card
 */
async function extractCardBasicData(cardElement: any): Promise<{
  permalink: string | null;
  text: string | null;
  publishedDate: string | null;
  reactionCount: string | null;
  commentCount: string | null;
  shareCount: string | null;
}> {
  const permalink = await cardElement.locator('a[href*="/posts/"], a[href*="/activity-"]').first().getAttribute('href');
  const text = await cardElement.locator('.feed-shared-update-v2__description-wrapper .break-words, .feed-shared-text .break-words').first().textContent();
  const publishedDate = await cardElement.locator('time, .feed-shared-actor__sub-description time').first().textContent();
  
  // Extract engagement counts
  const reactionCount = await cardElement.locator('.social-counts-reactions__count').first().textContent();
  const commentCount = await cardElement.locator('.social-counts-comments__count').first().textContent();
  const shareCount = await cardElement.locator('.social-counts-shares__count').first().textContent();

  return {
    permalink: permalink ? makeAbsoluteUrl(permalink) : null,
    text,
    publishedDate,
    reactionCount,
    commentCount,
    shareCount,
  };
}

/**
 * Extract additional data from permalink page
 */
async function extractPermalinkData(
  page: Page,
  permalink: string
): Promise<{
  mediaTypes: string[];
  mediaUrls: string[];
  externalLink: string | null;
}> {
  const result = {
    mediaTypes: [] as string[],
    mediaUrls: [] as string[],
    externalLink: null as string | null,
  };

  try {
    // Navigate to permalink to get additional data
    await page.goto(permalink, { 
      waitUntil: 'domcontentloaded',
      timeout: 15000 
    });

    await randomDelay(1000, 2000);

    // Extract media information
    await extractMediaData(page, result);

    // Extract external links
    result.externalLink = await extractExternalLink(page);

  } catch (error) {
    logger.warn('Failed to extract permalink data', {
      permalink,
      error: (error as Error).message,
    });
  }

  return result;
}

/**
 * Extract media data from page
 */
async function extractMediaData(
  page: Page,
  result: {
    mediaTypes: string[];
    mediaUrls: string[];
  }
): Promise<void> {
  // Extract images
  const images = await page.locator('img[src*="media"], img[src*="dms/"]').all();
  for (const img of images) {
    const src = await img.getAttribute('src');
    if (src && isPublicMediaUrl(src)) {
      result.mediaTypes.push('image');
      result.mediaUrls.push(src);
    }
  }

  // Extract videos
  const videos = await page.locator('video source, video').all();
  for (const video of videos) {
    const src = await video.getAttribute('src') || await video.getAttribute('data-src');
    if (src && isPublicMediaUrl(src)) {
      result.mediaTypes.push('video');
      result.mediaUrls.push(src);
    }
  }

  // Extract documents/PDFs
  const documents = await page.locator('a[href*=".pdf"], a[href*=".doc"], a[href*="document"]').all();
  for (const doc of documents) {
    const href = await doc.getAttribute('href');
    if (href && isPublicMediaUrl(href)) {
      result.mediaTypes.push('document');
      result.mediaUrls.push(href);
    }
  }
}

/**
 * Extract external link from page
 */
async function extractExternalLink(page: Page): Promise<string | null> {
  const externalLinkSelectors = [
    '.feed-shared-external-url__meta a',
    '.feed-shared-article a[href*="http"]',
    'a[data-test-id="article-link"]'
  ];

  for (const selector of externalLinkSelectors) {
    try {
      const element = page.locator(selector).first();
      const href = await element.getAttribute('href');
      
      if (href && href.startsWith('http') && !href.includes('linkedin.com')) {
        return href;
      }
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Utility functions
 */

function makeAbsoluteUrl(url: string): string {
  if (url.startsWith('http')) return url;
  if (url.startsWith('/')) return `https://www.linkedin.com${url}`;
  return url;
}

function extractItemId(permalink: string | null): string | null {
  if (!permalink) return null;
  
  const match = permalink.match(/\/posts\/([^\/\?]+)/);
  return match ? match[1] : null;
}

function parseCount(countText: string | null): number | null {
  if (!countText) return null;
  
  const cleaned = countText.replace(/[,\s]/g, '');
  const number = parseInt(cleaned);
  return isNaN(number) ? null : number;
}

function isPublicMediaUrl(url: string): boolean {
  return (
    url.startsWith('http') &&
    !url.includes('private') &&
    !url.includes('auth') &&
    (url.includes('media-exp') || url.includes('media.licdn.com') || url.includes('dms.licdn.com'))
  );
}

/**
 * Check if activity type is available on profile
 */
export async function checkActivityTypeAvailability(
  page: Page,
  profileUrl: string,
  itemType: ItemType
): Promise<boolean> {
  try {
    const activityUrl = getActivityUrl(profileUrl, itemType);
    
    await page.goto(activityUrl, { 
      waitUntil: 'domcontentloaded',
      timeout: 15000 
    });
    
    await randomDelay(2000, 3000);

    // Check for content or empty state
    const hasContent = await page.locator('.feed-shared-update-v2').isVisible({ timeout: 5000 });
    const isEmpty = await page.locator('.artdeco-empty-state').isVisible({ timeout: 3000 });

    return hasContent || isEmpty; // Both indicate the section is accessible

  } catch (error) {
    logger.warn(`Activity type ${itemType} not available`, {
      profileUrl,
      error: (error as Error).message,
    });
    return false;
  }
}