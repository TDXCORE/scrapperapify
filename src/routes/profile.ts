import { Page } from 'playwright';
import { logger, logProfile, logError } from '../lib/logger.js';
import { ProfileMeta, ScrapingError } from '../types/index.js';
import { PROFILE_SELECTORS } from '../lib/selectors.js';
import { 
  extractWithSelectors, 
  parseNumber, 
  normalizeConnections,
  randomDelay,
  retryWithBackoff
} from '../lib/utils.js';

/**
 * Scrape profile metadata from LinkedIn profile page
 */
export async function scrapeProfileMeta(
  page: Page,
  profileUrl: string
): Promise<ProfileMeta> {
  try {
    logger.info(`Scraping profile metadata`, { profileUrl });

    // Navigate to profile page
    await page.goto(profileUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    // Wait for page to load and add human delay
    await randomDelay(2000, 4000);
    
    // Wait for profile content to be visible
    await waitForProfileContent(page);

    // Extract profile data with retry mechanism
    const profileData = await retryWithBackoff(
      () => extractProfileData(page),
      3,
      2000
    );

    // Validate and normalize the data
    const profileMeta: ProfileMeta = {
      profile_name: profileData.profile_name || 'Unknown Profile',
      profile_url: profileUrl,
      followers_count: parseNumber(profileData.followers_count),
      connections_count: normalizeConnections(profileData.connections_count),
      connections_visible: !!profileData.connections_count,
    };

    // Log successful extraction
    logProfile(profileUrl, profileMeta);

    return profileMeta;

  } catch (error) {
    const scrapingError = new ScrapingError(
      `Failed to scrape profile metadata: ${(error as Error).message}`
    );
    logError(scrapingError, { profileUrl, context: 'profile_scraping' });
    throw scrapingError;
  }
}

/**
 * Wait for profile content to be visible
 */
async function waitForProfileContent(page: Page): Promise<void> {
  const selectors = [
    'h1.text-heading-xlarge',
    '.pv-text-details__left-panel h1',
    '.pv-profile-section',
    '.ph5'
  ];

  let contentFound = false;
  
  for (const selector of selectors) {
    try {
      await page.waitForSelector(selector, { timeout: 10000 });
      contentFound = true;
      break;
    } catch {
      continue;
    }
  }

  if (!contentFound) {
    throw new ScrapingError('Profile content not found - page may not have loaded correctly');
  }

  // Additional wait for dynamic content
  await randomDelay(1500, 3000);
}

/**
 * Extract profile data using robust selectors
 */
async function extractProfileData(page: Page): Promise<Record<string, string | null>> {
  logger.info('Extracting profile data with selectors');

  // Check if we're on the correct page type
  await validateProfilePage(page);

  // Extract data using selector fallbacks
  const data = await extractWithSelectors(page, PROFILE_SELECTORS);

  // Additional validation and cleaning
  if (!data.profile_name) {
    // Try alternative extraction methods
    data.profile_name = await extractProfileNameAlternative(page);
  }

  if (!data.followers_count && !data.connections_count) {
    // Try to extract from alternative locations
    const alternativeData = await extractConnectionDataAlternative(page);
    data.followers_count = data.followers_count || alternativeData.followers;
    data.connections_count = data.connections_count || alternativeData.connections;
  }

  logger.info('Profile data extracted', {
    hasName: !!data.profile_name,
    hasFollowers: !!data.followers_count,
    hasConnections: !!data.connections_count,
  });

  return data;
}

/**
 * Validate that we're on a LinkedIn profile page
 */
async function validateProfilePage(page: Page): Promise<void> {
  const url = page.url();
  
  if (!url.includes('linkedin.com/in/') && !url.includes('linkedin.com/company/')) {
    throw new ScrapingError(
      `Invalid profile URL: ${url}. Expected LinkedIn profile or company page.`
    );
  }

  // Check for profile indicators
  const profileIndicators = [
    '.pv-profile-section',
    '.pv-top-card',
    '.ph5',
    '[data-test-id="profile"]'
  ];

  let isProfilePage = false;
  for (const indicator of profileIndicators) {
    if (await page.locator(indicator).isVisible({ timeout: 5000 })) {
      isProfilePage = true;
      break;
    }
  }

  if (!isProfilePage) {
    // Check if we hit a login wall or access restriction
    const restrictionSelectors = [
      '.login-form',
      '.auth-wall',
      '[data-test-id="sign-in-form"]',
      '.permission-error'
    ];

    for (const selector of restrictionSelectors) {
      if (await page.locator(selector).isVisible({ timeout: 2000 })) {
        throw new ScrapingError(
          'Access restricted - login required or profile not accessible'
        );
      }
    }

    throw new ScrapingError('Unable to identify this as a valid LinkedIn profile page');
  }
}

/**
 * Alternative method to extract profile name
 */
async function extractProfileNameAlternative(page: Page): Promise<string | null> {
  const alternativeSelectors = [
    'title', // Page title often contains the name
    'meta[property="og:title"]',
    'meta[name="twitter:title"]',
    '.pv-top-card h1',
    '.profile-photo-edit__preview-title-text'
  ];

  for (const selector of alternativeSelectors) {
    try {
      let text: string | null = null;
      
      if (selector === 'title') {
        text = await page.title();
      } else if (selector.includes('meta')) {
        const element = page.locator(selector);
        text = await element.getAttribute('content');
      } else {
        const element = page.locator(selector);
        text = await element.textContent();
      }

      if (text) {
        // Clean the title text (remove " | LinkedIn" suffix, etc.)
        const cleaned = text
          .replace(/\s*\|\s*LinkedIn.*$/i, '')
          .replace(/\s*-\s*LinkedIn.*$/i, '')
          .trim();
        
        if (cleaned && cleaned.length > 2) {
          logger.info(`Profile name extracted from ${selector}:`, { name: cleaned });
          return cleaned;
        }
      }
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Alternative method to extract connection data
 */
async function extractConnectionDataAlternative(page: Page): Promise<{
  followers: string | null;
  connections: string | null;
}> {
  // Try to find connection data in different parts of the page
  const alternativeAreas = [
    '.pv-top-card--list',
    '.pv-top-card__connections',
    '.pv-profile-section__connections',
    '.profile-topcard'
  ];

  for (const area of alternativeAreas) {
    try {
      const areaElement = page.locator(area);
      if (await areaElement.isVisible({ timeout: 3000 })) {
        // Look for text patterns that indicate follower/connection counts
        const text = await areaElement.textContent();
        if (text) {
          const followers = extractFollowersFromText(text);
          const connections = extractConnectionsFromText(text);
          
          if (followers || connections) {
            logger.info(`Connection data found in ${area}`, { followers, connections });
            return { followers, connections };
          }
        }
      }
    } catch {
      continue;
    }
  }

  return { followers: null, connections: null };
}

/**
 * Extract follower count from text using regex patterns
 */
function extractFollowersFromText(text: string): string | null {
  const patterns = [
    /(\d+(?:,\d+)*)\s+followers/i,
    /(\d+(?:\.\d+)?[kmb]?)\s+followers/i,
    /followers[:\s]+(\d+(?:,\d+)*)/i,
    /(\d+(?:,\d+)*)\s+seguidores/i, // Spanish
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1];
    }
  }

  return null;
}

/**
 * Extract connection count from text using regex patterns
 */
function extractConnectionsFromText(text: string): string | null {
  const patterns = [
    /(\d+\+?)\s+connections?/i,
    /connections?[:\s]+(\d+\+?)/i,
    /(\d+(?:,\d+)*)\s+connections?/i,
    /(\d+\+?)\s+conexiones/i, // Spanish
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1];
    }
  }

  return null;
}

/**
 * Check if profile has activity section accessible
 */
export async function hasActivityAccess(page: Page, profileUrl: string): Promise<boolean> {
  try {
    const activityUrl = `${profileUrl.replace(/\/$/, '')}/recent-activity/`;
    
    // Navigate to activity page to test access
    await page.goto(activityUrl, { 
      waitUntil: 'domcontentloaded',
      timeout: 15000 
    });
    
    await randomDelay(2000, 3000);

    // Check for activity content or access restrictions
    const hasActivity = await page.locator('.scaffold-finite-scroll').isVisible({ timeout: 5000 });
    const hasRestriction = await page.locator('.permission-error, .auth-wall').isVisible({ timeout: 2000 });

    if (hasRestriction) {
      logger.warn('Activity access restricted', { profileUrl });
      return false;
    }

    logger.info('Activity access check', { profileUrl, hasActivity });
    return hasActivity;

  } catch (error) {
    logger.warn('Activity access check failed', {
      profileUrl,
      error: (error as Error).message,
    });
    return false;
  }
}