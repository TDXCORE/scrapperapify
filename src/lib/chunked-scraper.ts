import { Page } from 'playwright';
import { logger, logScrapedPosts, logWaitTime, logScrapingFrom } from './logger.js';
import { LinkedInItem, ProfileMeta, ItemType } from '../types/index.js';
import { randomDelay } from './utils.js';

/**
 * Chunked scraper that mimics the reference actor behavior:
 * - Scrapes 10 posts at a time
 * - Waits 2-8 seconds between batches 
 * - Logs in the same format
 * - Targets exactly 50 posts per profile
 */
export class ChunkedLinkedInScraper {
  private readonly POSTS_PER_BATCH = 10;
  private readonly MIN_WAIT_MS = 2000; // 2 seconds
  private readonly MAX_WAIT_MS = 8000; // 8 seconds
  private readonly DEFAULT_TARGET_POSTS = 50;

  constructor(
    private page: Page,
    private profileMeta: ProfileMeta
  ) {}

  /**
   * Scrape posts in chunks matching reference actor behavior
   */
  async scrapePostsInChunks(
    profileUrl: string,
    targetPostCount: number = this.DEFAULT_TARGET_POSTS
  ): Promise<LinkedInItem[]> {
    const allPosts: LinkedInItem[] = [];
    let currentBatch = 1;
    const totalBatches = Math.ceil(targetPostCount / this.POSTS_PER_BATCH);

    logger.info(`Starting chunked scraping for ${profileUrl}`, {
      targetPosts: targetPostCount,
      batchSize: this.POSTS_PER_BATCH,
      estimatedBatches: totalBatches,
    });

    // Navigate to profile activity
    const activityUrl = `${profileUrl.replace(/\/$/, '')}/recent-activity/all/`;
    await this.page.goto(activityUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    await randomDelay(3000, 5000); // Initial page load wait

    while (allPosts.length < targetPostCount && currentBatch <= totalBatches * 2) {
      // Log exactly like reference actor: "Scraping posts from https://www.linkedin.com/in/eordax/"
      logScrapingFrom(profileUrl);

      try {
        // Scrape current batch of posts
        const batchPosts = await this.scrapeBatchOfPosts(
          Math.min(this.POSTS_PER_BATCH, targetPostCount - allPosts.length)
        );

        if (batchPosts.length === 0) {
          logger.warn('No posts found in current batch, stopping');
          break;
        }

        // Add to total collection
        allPosts.push(...batchPosts);

        // Log scraped count exactly like reference: "Scraped 10 posts"
        logScrapedPosts(batchPosts.length);

        // Check if we've reached target
        if (allPosts.length >= targetPostCount) {
          break;
        }

        // Log wait time exactly like reference: "Waiting 2-8 seconds"
        logWaitTime(2, 8);
        
        // Wait between batches (2-8 seconds)
        const waitTime = this.generateRandomWait();
        await new Promise(resolve => setTimeout(resolve, waitTime));

        // Scroll to load more posts
        await this.scrollForMoreContent();

        currentBatch++;

      } catch (error) {
        logger.error('Error in batch scraping', {
          batch: currentBatch,
          error: (error as Error).message,
          totalScraped: allPosts.length,
        });
        
        // Try to continue with next batch after a longer wait
        await randomDelay(5000, 10000);
        currentBatch++;
      }
    }

    logger.info(`Chunked scraping completed`, {
      profileUrl,
      totalPostsScraped: allPosts.length,
      targetPosts: targetPostCount,
      batchesProcessed: currentBatch - 1,
    });

    // Return exactly the target number of posts
    return allPosts.slice(0, targetPostCount);
  }

  /**
   * Scrape a single batch of posts (up to 10)
   */
  private async scrapeBatchOfPosts(maxPosts: number): Promise<LinkedInItem[]> {
    const posts: LinkedInItem[] = [];
    
    try {
      // Wait for posts to be visible
      await this.page.waitForSelector('.feed-shared-update-v2', { timeout: 10000 });

      // Get visible post elements
      const postElements = await this.page.locator('.feed-shared-update-v2').all();
      const elementsToProcess = Math.min(postElements.length, maxPosts);

      for (let i = 0; i < elementsToProcess; i++) {
        try {
          const postElement = postElements[i];
          const post = await this.extractPostFromElement(postElement);
          
          if (post) {
            posts.push(post);
          }

          // Small delay between individual post extractions
          await randomDelay(200, 500);

        } catch (error) {
          logger.warn(`Failed to extract post ${i}`, {
            error: (error as Error).message,
          });
          continue;
        }
      }

    } catch (error) {
      logger.error('Failed to scrape batch', {
        error: (error as Error).message,
        maxPosts,
      });
    }

    return posts;
  }

  /**
   * Extract post data from a single post element
   */
  private async extractPostFromElement(postElement: any): Promise<LinkedInItem | null> {
    try {
      // Extract basic post data
      const postUrl = await postElement.locator('a[href*="/posts/"], a[href*="/activity-"]').first().getAttribute('href');
      const postText = await postElement.locator('.feed-shared-update-v2__description-wrapper .break-words, .feed-shared-text .break-words').first().textContent();
      const publishedDate = await postElement.locator('time, .feed-shared-actor__sub-description time').first().textContent();

      // Extract engagement metrics
      const reactionCount = await this.extractCount(postElement, '.social-counts-reactions__count');
      const commentCount = await this.extractCount(postElement, '.social-counts-comments__count');
      const shareCount = await this.extractCount(postElement, '.social-counts-shares__count');

      if (!postUrl) {
        return null;
      }

      // Create LinkedIn item
      const item: LinkedInItem = {
        ...this.profileMeta,
        item_type: 'post',
        item_id: this.extractItemId(postUrl),
        item_url: this.makeAbsoluteUrl(postUrl),
        published_at: this.normalizeDate(publishedDate),
        caption: this.normalizeText(postText),
        reaction_count: reactionCount,
        comment_count: commentCount,
        share_count: shareCount,
        media_types: [], // Will be populated later if needed
        media_urls_public: [], // Will be populated later if needed
        external_link_url: null,
        hashtags: this.extractHashtags(postText || ''),
        mentions: this.extractMentions(postText || ''),
        language: this.detectLanguage(postText || ''),
        visibility_notes: null,
      };

      return item;

    } catch (error) {
      logger.warn('Failed to extract post from element', {
        error: (error as Error).message,
      });
      return null;
    }
  }

  /**
   * Generate random wait time between 2-8 seconds
   */
  private generateRandomWait(): number {
    return Math.floor(Math.random() * (this.MAX_WAIT_MS - this.MIN_WAIT_MS + 1)) + this.MIN_WAIT_MS;
  }

  /**
   * Scroll to load more content - optimized for LinkedIn's infinite scroll
   */
  private async scrollForMoreContent(): Promise<void> {
    try {
      // Get current post count before scrolling
      const beforeCount = await this.page.locator('.feed-shared-update-v2').count();

      // Scroll down gradually to trigger LinkedIn's infinite scroll
      for (let i = 0; i < 3; i++) {
        await this.page.evaluate(() => {
          window.scrollBy(0, window.innerHeight * 0.8);
        });
        await randomDelay(1000, 1500);
      }

      // Wait for LinkedIn's infinite scroll to load new content
      await randomDelay(2000, 4000);

      // Check if new content was loaded
      const afterCount = await this.page.locator('.feed-shared-update-v2').count();
      
      if (afterCount <= beforeCount) {
        // Try alternative scroll method if no new content
        await this.page.evaluate(() => {
          const posts = document.querySelectorAll('.feed-shared-update-v2');
          if (posts.length > 0) {
            posts[posts.length - 1].scrollIntoView({ behavior: 'smooth' });
          }
        });
        await randomDelay(2000, 3000);
      }

      // Scroll back up to keep processed posts in a good position
      await this.page.evaluate(() => {
        window.scrollBy(0, -window.innerHeight * 0.3);
      });

    } catch (error) {
      logger.warn('Failed to scroll for more content');
    }
  }

  /**
   * Helper methods
   */
  private async extractCount(element: any, selector: string): Promise<number | null> {
    try {
      const text = await element.locator(selector).first().textContent();
      if (!text) return null;
      
      const count = parseInt(text.replace(/[,\s]/g, ''));
      return isNaN(count) ? null : count;
    } catch {
      return null;
    }
  }

  private makeAbsoluteUrl(url: string): string {
    if (url.startsWith('http')) return url;
    if (url.startsWith('/')) return `https://www.linkedin.com${url}`;
    return url;
  }

  private extractItemId(url: string): string | null {
    const match = url.match(/\/posts\/([^\/\?]+)/);
    return match ? match[1] : null;
  }

  private normalizeDate(dateText: string | null): string {
    if (!dateText) return new Date().toISOString();
    
    // Handle relative dates (1d, 2w, etc.)
    const now = new Date();
    const relativeMatch = dateText.toLowerCase().match(/(\d+)([smhdwmy])/);
    
    if (relativeMatch) {
      const value = parseInt(relativeMatch[1]);
      const unit = relativeMatch[2];
      
      switch (unit) {
        case 's': return new Date(now.getTime() - value * 1000).toISOString();
        case 'm': return new Date(now.getTime() - value * 60000).toISOString();
        case 'h': return new Date(now.getTime() - value * 3600000).toISOString();
        case 'd': return new Date(now.getTime() - value * 86400000).toISOString();
        case 'w': return new Date(now.getTime() - value * 604800000).toISOString();
        case 'M': return new Date(now.getTime() - value * 2629746000).toISOString();
        case 'y': return new Date(now.getTime() - value * 31556952000).toISOString();
        default: return now.toISOString();
      }
    }
    
    return now.toISOString();
  }

  private normalizeText(text: string | null): string {
    if (!text) return '';
    return text.replace(/\s+/g, ' ').replace(/…\s*(ver más|see more)/gi, '').trim();
  }

  private extractHashtags(text: string): string[] {
    const hashtags = text.match(/#[\w\u0080-\u00ff]+/g) || [];
    return hashtags.map(tag => tag.toLowerCase());
  }

  private extractMentions(text: string): string[] {
    const mentions = text.match(/@[\w\u0080-\u00ff]+/g) || [];
    return mentions.map(mention => mention.toLowerCase());
  }

  private detectLanguage(text: string): string | null {
    if (!text || text.length < 10) return null;

    const spanish = /\b(el|la|los|las|de|del|en|con|por|para|que|es|son|un|una|y|o|pero|también|muy|más|como|cuando|donde)\b/gi;
    const english = /\b(the|be|to|of|and|a|in|that|have|i|it|for|not|on|with|he|as|you|do|at|this|but|his|by|from)\b/gi;

    const spanishMatches = (text.match(spanish) || []).length;
    const englishMatches = (text.match(english) || []).length;

    if (spanishMatches > englishMatches * 1.5) return 'es';
    if (englishMatches > spanishMatches * 1.5) return 'en';
    
    return null;
  }
}