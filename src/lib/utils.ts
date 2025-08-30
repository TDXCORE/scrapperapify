import { Page } from 'playwright';
import { logger, logRateLimit } from './logger.js';
import { SelectorConfig, SelectorMap } from '../types/index.js';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime.js';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';

// Extend dayjs with plugins
dayjs.extend(relativeTime);
dayjs.extend(customParseFormat);

/**
 * Generate random delay between min and max milliseconds
 */
export function randomDelay(min: number, max: number): Promise<void> {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise(resolve => setTimeout(resolve, delay));
}

/**
 * Get text content using multiple selector fallbacks
 */
export async function getTextBySelectors(
  page: Page,
  selectors: string[],
  options: { timeout?: number; attribute?: string } = {}
): Promise<string | null> {
  const { timeout = 5000, attribute } = options;

  for (const selector of selectors) {
    try {
      const element = page.locator(selector).first();
      await element.waitFor({ timeout: timeout / selectors.length });

      if (attribute) {
        return await element.getAttribute(attribute);
      } else {
        return await element.textContent();
      }
    } catch {
      // Continue to next selector
      continue;
    }
  }

  return null;
}

/**
 * Extract text using selector configuration
 */
export async function extractWithSelectors(
  page: Page,
  selectorMap: SelectorMap
): Promise<Record<string, any>> {
  const result: Record<string, any> = {};

  for (const [key, config] of Object.entries(selectorMap)) {
    const selectors = [config.primary, ...config.fallbacks];
    
    if (config.multiple) {
      result[key] = await getMultipleTexts(page, selectors, {
        attribute: config.attribute,
      });
    } else {
      result[key] = await getTextBySelectors(page, selectors, {
        attribute: config.attribute,
      });
    }
  }

  return result;
}

/**
 * Get multiple text contents from multiple selectors
 */
export async function getMultipleTexts(
  page: Page,
  selectors: string[],
  options: { attribute?: string } = {}
): Promise<string[]> {
  const { attribute } = options;
  const results: string[] = [];

  for (const selector of selectors) {
    try {
      const elements = page.locator(selector);
      const count = await elements.count();

      for (let i = 0; i < count; i++) {
        const element = elements.nth(i);
        let text: string | null;

        if (attribute) {
          text = await element.getAttribute(attribute);
        } else {
          text = await element.textContent();
        }

        if (text && text.trim()) {
          results.push(text.trim());
        }
      }
    } catch {
      // Continue to next selector
      continue;
    }
  }

  return [...new Set(results)]; // Remove duplicates
}

/**
 * Normalize follower/connection counts from text
 */
export function parseNumber(text: string | null): number | null {
  if (!text) return null;

  // Clean the text
  const cleaned = text.toLowerCase().replace(/[,\s]/g, '');

  // Handle "500+" format for connections
  if (cleaned.includes('+')) {
    return cleaned; // Return as string for "500+" format
  }

  // Extract numbers with K, M, B suffixes
  const match = cleaned.match(/(\d+(?:\.\d+)?)\s*([kmb])?/);
  if (!match) return null;

  const number = parseFloat(match[1]);
  const suffix = match[2];

  switch (suffix) {
    case 'k':
      return Math.round(number * 1000);
    case 'm':
      return Math.round(number * 1000000);
    case 'b':
      return Math.round(number * 1000000000);
    default:
      return Math.round(number);
  }
}

/**
 * Normalize connections count (can be number or "500+" string)
 */
export function normalizeConnections(text: string | null): string | number | null {
  if (!text) return null;

  const cleaned = text.toLowerCase().replace(/[,\s]/g, '');

  // If it contains "+", return as string
  if (cleaned.includes('+')) {
    const match = cleaned.match(/(\d+)\+/);
    return match ? `${match[1]}+` : text;
  }

  // Otherwise parse as number
  return parseNumber(text);
}

/**
 * Parse relative dates from LinkedIn (e.g., "1d", "2w", "3m")
 */
export function parseRelativeDate(text: string | null): string {
  if (!text) return new Date().toISOString();

  const now = dayjs();
  const cleaned = text.toLowerCase().trim();

  // Handle relative time formats
  const relativeMatch = cleaned.match(/(\d+)\s*([smhdwmy])/);
  if (relativeMatch) {
    const value = parseInt(relativeMatch[1]);
    const unit = relativeMatch[2];

    let date = now;
    switch (unit) {
      case 's':
        date = now.subtract(value, 'second');
        break;
      case 'm':
        date = now.subtract(value, 'minute');
        break;
      case 'h':
        date = now.subtract(value, 'hour');
        break;
      case 'd':
        date = now.subtract(value, 'day');
        break;
      case 'w':
        date = now.subtract(value, 'week');
        break;
      case 'M':
        date = now.subtract(value, 'month');
        break;
      case 'y':
        date = now.subtract(value, 'year');
        break;
    }

    return date.toISOString();
  }

  // Try to parse as absolute date
  const absoluteDate = dayjs(cleaned);
  if (absoluteDate.isValid()) {
    return absoluteDate.toISOString();
  }

  // Fallback to current date
  return now.toISOString();
}

/**
 * Extract hashtags from text
 */
export function extractHashtags(text: string): string[] {
  if (!text) return [];
  
  const hashtags = text.match(/#[\w\u0080-\u00ff]+/g) || [];
  return hashtags.map(tag => tag.toLowerCase());
}

/**
 * Extract mentions from text
 */
export function extractMentions(text: string): string[] {
  if (!text) return [];
  
  const mentions = text.match(/@[\w\u0080-\u00ff]+/g) || [];
  return mentions.map(mention => mention.toLowerCase());
}

/**
 * Clean and normalize caption text
 */
export function normalizeCaption(text: string | null): string {
  if (!text) return '';
  
  return text
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/…\s*ver más/gi, '') // Remove "see more" in Spanish
    .replace(/…\s*see more/gi, '') // Remove "see more" in English
    .trim();
}

/**
 * Detect language of text (simple heuristic)
 */
export function detectLanguage(text: string): string | null {
  if (!text || text.length < 10) return null;

  const spanish = /\b(el|la|los|las|de|del|en|con|por|para|que|es|son|un|una|y|o|pero|también|muy|más|como|cuando|donde|quien|cual|todo|todos|todas|este|esta|estos|estas|ese|esa|esos|esas|aquel|aquella|aquellos|aquellas)\b/gi;
  const english = /\b(the|be|to|of|and|a|in|that|have|i|it|for|not|on|with|he|as|you|do|at|this|but|his|by|from|they|she|her|or|an|will|my|one|all|would|there|their|what|so|up|out|if|about|who|get|which|go|me|when|make|can|like|time|no|just|him|know|take|people|into|year|your|good|some|could|them|see|other|than|then|now|look|only|come|its|over|think|also|back|after|use|two|how|our|work|first|well|way|even|new|want|because|any|these|give|day|most|us)\b/gi;

  const spanishMatches = (text.match(spanish) || []).length;
  const englishMatches = (text.match(english) || []).length;

  if (spanishMatches > englishMatches * 1.5) return 'es';
  if (englishMatches > spanishMatches * 1.5) return 'en';
  
  return null;
}

/**
 * Scroll page incrementally with human-like behavior
 */
export async function scrollWithDelay(
  page: Page,
  options: {
    maxScrolls: number;
    scrollDelay: number;
    itemSelector: string;
    stopWhenNoNew?: boolean;
  }
): Promise<number> {
  const { maxScrolls, scrollDelay, itemSelector, stopWhenNoNew = true } = options;
  
  let scrollCount = 0;
  let previousItemCount = 0;
  let noNewItemsCount = 0;

  logger.info(`Starting scroll operation`, { maxScrolls, itemSelector });

  for (let i = 0; i < maxScrolls; i++) {
    // Get current item count
    const currentItemCount = await page.locator(itemSelector).count();
    
    // Scroll down
    await page.evaluate(() => {
      window.scrollBy(0, window.innerHeight * 0.8);
    });

    scrollCount++;
    
    // Wait for content to load
    await randomDelay(scrollDelay * 0.8, scrollDelay * 1.2);

    // Check if new items were loaded
    if (stopWhenNoNew) {
      if (currentItemCount === previousItemCount) {
        noNewItemsCount++;
        if (noNewItemsCount >= 3) { // Stop if no new items for 3 consecutive scrolls
          logger.info('No new items found, stopping scroll', {
            finalItemCount: currentItemCount,
            scrollsPerformed: scrollCount,
          });
          break;
        }
      } else {
        noNewItemsCount = 0; // Reset counter if new items found
      }
    }

    previousItemCount = currentItemCount;

    // Log progress
    if (scrollCount % 5 === 0) {
      logger.info(`Scroll progress`, {
        scrollsPerformed: scrollCount,
        itemsFound: currentItemCount,
      });
    }
  }

  const finalItemCount = await page.locator(itemSelector).count();
  logger.info(`Scroll operation completed`, {
    totalScrolls: scrollCount,
    finalItemCount,
  });

  return finalItemCount;
}

/**
 * Wait for selector with multiple fallbacks
 */
export async function waitForAnySelector(
  page: Page,
  selectors: string[],
  timeout: number = 10000
): Promise<string | null> {
  const promises = selectors.map(selector => 
    page.waitForSelector(selector, { timeout }).then(() => selector).catch(() => null)
  );
  
  const result = await Promise.race(promises);
  return result;
}

/**
 * Apply rate limiting with jitter
 */
export async function applyRateLimit(
  min: number,
  max: number,
  reason: string = 'general'
): Promise<void> {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  logRateLimit(delay, reason);
  await new Promise(resolve => setTimeout(resolve, delay));
}

/**
 * Retry function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt === maxRetries) {
        throw lastError;
      }

      const delay = baseDelay * Math.pow(2, attempt - 1);
      logger.warn(`Retry attempt ${attempt} failed, waiting ${delay}ms`, {
        error: lastError.message,
        attempt,
        maxRetries,
      });
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

/**
 * Check if URL is a valid LinkedIn profile URL
 */
export function isValidLinkedInProfileUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return (
      urlObj.hostname === 'www.linkedin.com' &&
      (urlObj.pathname.startsWith('/in/') || urlObj.pathname.startsWith('/company/'))
    );
  } catch {
    return false;
  }
}

/**
 * Generate activity URL for specific type
 */
export function getActivityUrl(profileUrl: string, type: string): string {
  const baseUrl = profileUrl.replace(/\/$/, '');
  
  switch (type) {
    case 'post':
      return `${baseUrl}/recent-activity/all/`;
    case 'newsletter':
      return `${baseUrl}/recent-activity/newsletters/`;
    case 'event':
      return `${baseUrl}/recent-activity/events/`;
    default:
      return `${baseUrl}/recent-activity/all/`;
  }
}