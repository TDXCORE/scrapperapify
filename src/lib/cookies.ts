import { Page, BrowserContext, Cookie } from 'playwright';
import { logger, logSession, logError, logAuthentication } from './logger.js';
import { LinkedInCookie, AuthenticationError } from '../types/index.js';

/**
 * Cookie-based authentication manager for LinkedIn
 */
export class CookieAuthManager {
  private cookies: LinkedInCookie[] = [];
  private userAgent?: string;

  constructor(cookies?: LinkedInCookie[], userAgent?: string) {
    this.cookies = cookies || [];
    this.userAgent = userAgent;
  }

  /**
   * Parse cookies from different input formats
   */
  static parseCookies(input: {
    cookies?: LinkedInCookie[];
    cookiesJson?: string;
  }): LinkedInCookie[] {
    try {
      // If structured cookies provided
      if (input.cookies && input.cookies.length > 0) {
        return input.cookies;
      }

      // If JSON string provided
      if (input.cookiesJson) {
        const parsed = JSON.parse(input.cookiesJson);
        
        // Handle array of cookies
        if (Array.isArray(parsed)) {
          return parsed.map(cookie => CookieAuthManager.normalizeCookie(cookie));
        }
        
        // Handle single cookie object
        if (typeof parsed === 'object') {
          return [CookieAuthManager.normalizeCookie(parsed)];
        }
      }

      throw new Error('No valid cookies provided');

    } catch (error) {
      throw new AuthenticationError(
        `Failed to parse cookies: ${(error as Error).message}`
      );
    }
  }

  /**
   * Normalize cookie format to ensure compatibility with EditThisCookie and other formats
   */
  static normalizeCookie(cookie: any): LinkedInCookie {
    // Handle EditThisCookie format specifically
    const sameSiteValue = cookie.sameSite === 'no_restriction' ? 'None' : 
                         cookie.sameSite === null ? 'Lax' : 
                         cookie.sameSite || 'Lax';

    return {
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain || '.linkedin.com',
      path: cookie.path || '/',
      // Handle both expires and expirationDate fields
      expires: cookie.expires || cookie.expirationDate,
      httpOnly: cookie.httpOnly || false,
      secure: cookie.secure !== false, // Default to true
      sameSite: sameSiteValue as 'Strict' | 'Lax' | 'None',
    };
  }

  /**
   * Set up browser context with LinkedIn cookies
   */
  async setupBrowserContext(context: BrowserContext): Promise<void> {
    try {
      logger.info('Setting up browser context with LinkedIn cookies', {
        cookieCount: this.cookies.length,
        hasUserAgent: !!this.userAgent,
      });

      // Set user agent if provided
      if (this.userAgent) {
        await context.setExtraHTTPHeaders({
          'User-Agent': this.userAgent,
        });
      }

      // Convert cookies to Playwright format
      const playwrightCookies = this.cookies.map(cookie => this.toPlaywrightCookie(cookie));

      // Add cookies to context
      await context.addCookies(playwrightCookies);

      logSession('cookies_injected', {
        cookieCount: playwrightCookies.length,
        domains: [...new Set(playwrightCookies.map(c => c.domain))],
      });

    } catch (error) {
      logError(error as Error, { context: 'cookie_setup' });
      throw new AuthenticationError(
        `Failed to setup browser context: ${(error as Error).message}`
      );
    }
  }

  /**
   * Inject cookies into existing page
   */
  async injectCookies(page: Page): Promise<void> {
    try {
      logger.info('Injecting LinkedIn cookies into page', {
        cookieCount: this.cookies.length,
        currentUrl: page.url(),
      });

      // Navigate to LinkedIn first to set domain context
      await page.goto('https://www.linkedin.com', { 
        waitUntil: 'domcontentloaded',
        timeout: 15000 
      });

      // Convert and add cookies
      const playwrightCookies = this.cookies.map(cookie => this.toPlaywrightCookie(cookie));
      await page.context().addCookies(playwrightCookies);

      logSession('cookies_injected_page', {
        cookieCount: playwrightCookies.length,
        pageUrl: page.url(),
      });

    } catch (error) {
      logError(error as Error, { context: 'cookie_injection' });
      throw new AuthenticationError(
        `Failed to inject cookies: ${(error as Error).message}`
      );
    }
  }

  /**
   * Validate that cookies provide authenticated access
   */
  async validateAuthentication(page: Page): Promise<boolean> {
    try {
      logger.info('Validating LinkedIn authentication with cookies');

      // Navigate to LinkedIn feed (requires authentication)
      await page.goto('https://www.linkedin.com/feed/', {
        waitUntil: 'domcontentloaded',
        timeout: 20000,
      });

      // Wait a bit for page to load
      await page.waitForTimeout(3000);

      // Check for authenticated state indicators
      const authenticationChecks = [
        // Primary navigation (main indicator)
        { selector: 'nav[aria-label="Primary Navigation"]', timeout: 5000 },
        { selector: '.global-nav__me', timeout: 5000 },
        { selector: '[data-test-id="nav-me-menu"]', timeout: 3000 },
        
        // Feed indicators
        { selector: '.feed-identity-module', timeout: 3000 },
        { selector: '.feed-shared-update-v2', timeout: 3000 },
      ];

      // Check for login/unauthenticated indicators
      const unauthenticatedChecks = [
        { selector: '.login-form', timeout: 2000 },
        { selector: '[data-test-id="sign-in-form"]', timeout: 2000 },
        { selector: '.auth-wall', timeout: 2000 },
        { selector: '.guest-homepage', timeout: 2000 },
      ];

      // First check if we're on an unauthenticated page
      for (const check of unauthenticatedChecks) {
        try {
          const element = page.locator(check.selector);
          if (await element.isVisible({ timeout: check.timeout })) {
            logger.warn(`Unauthenticated indicator found: ${check.selector}`);
            logAuthentication(false, { 
              reason: 'unauthenticated_page',
              indicator: check.selector 
            });
            return false;
          }
        } catch {
          // Element not found, continue checking
          continue;
        }
      }

      // Then check for authenticated indicators
      for (const check of authenticationChecks) {
        try {
          const element = page.locator(check.selector);
          if (await element.isVisible({ timeout: check.timeout })) {
            logger.info(`Authentication confirmed with: ${check.selector}`);
            logAuthentication(true, { 
              indicator: check.selector,
              method: 'cookies' 
            });
            return true;
          }
        } catch {
          // Element not found, continue checking
          continue;
        }
      }

      // Additional check: look for profile information in page
      try {
        const title = await page.title();
        const url = page.url();
        
        if (title.includes('LinkedIn') && url.includes('linkedin.com/feed')) {
          logger.info('Authentication validated through page title and URL');
          logAuthentication(true, { 
            method: 'cookies',
            indicator: 'page_context' 
          });
          return true;
        }
      } catch {
        // Ignore title/URL check errors
      }

      logger.warn('Authentication validation failed - no authenticated indicators found');
      logAuthentication(false, { reason: 'no_auth_indicators' });
      return false;

    } catch (error) {
      logger.error('Authentication validation error', {
        error: (error as Error).message,
        url: page.url(),
      });
      logAuthentication(false, { 
        reason: 'validation_error',
        error: (error as Error).message 
      });
      return false;
    }
  }

  /**
   * Extract current cookies from page (for debugging/updating)
   */
  async extractCurrentCookies(page: Page): Promise<LinkedInCookie[]> {
    try {
      const cookies = await page.context().cookies();
      
      // Filter LinkedIn cookies only
      const linkedinCookies = cookies
        .filter(cookie => cookie.domain.includes('linkedin.com'))
        .map(cookie => ({
          name: cookie.name,
          value: cookie.value,
          domain: cookie.domain,
          path: cookie.path,
          expires: cookie.expires,
          httpOnly: cookie.httpOnly,
          secure: cookie.secure,
          sameSite: cookie.sameSite as 'Strict' | 'Lax' | 'None',
        }));

      logger.info('Extracted LinkedIn cookies', {
        totalCookies: cookies.length,
        linkedinCookies: linkedinCookies.length,
      });

      return linkedinCookies;

    } catch (error) {
      logError(error as Error, { context: 'cookie_extraction' });
      throw new Error(`Failed to extract cookies: ${(error as Error).message}`);
    }
  }

  /**
   * Check if cookies are likely expired
   */
  validateCookieExpiry(): { valid: boolean; expiredCookies: string[] } {
    const now = Date.now();
    const expiredCookies: string[] = [];

    for (const cookie of this.cookies) {
      if (cookie.expires && cookie.expires * 1000 < now) {
        expiredCookies.push(cookie.name);
      }
    }

    const isValid = expiredCookies.length === 0;

    if (!isValid) {
      logger.warn('Expired cookies detected', {
        expiredCount: expiredCookies.length,
        expiredCookies,
      });
    }

    return { valid: isValid, expiredCookies };
  }

  /**
   * Get essential LinkedIn cookies for authentication
   */
  getEssentialCookies(): string[] {
    return [
      'li_at', // Authentication token (most important)
      'JSESSIONID', // Session ID
      'li_rm', // Remember me
      'liap', // LinkedIn app
      'lms_ads', // LinkedIn marketing solutions
      'lms_analytics', // Analytics
      'UserMatchHistory', // User matching
      'AnalyticsSyncHistory', // Analytics sync
      'li_sugr', // Suggestions
      'BizographicsOptOut', // Bizographics opt-out
    ];
  }

  /**
   * Check if we have essential cookies
   */
  hasEssentialCookies(): { hasEssential: boolean; missing: string[] } {
    const essential = this.getEssentialCookies();
    const currentCookieNames = this.cookies.map(c => c.name);
    const missing = essential.filter(name => !currentCookieNames.includes(name));

    const hasEssential = missing.length === 0 || currentCookieNames.includes('li_at');

    return { hasEssential, missing };
  }

  /**
   * Convert to Playwright cookie format
   */
  private toPlaywrightCookie(cookie: LinkedInCookie): Cookie {
    return {
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      path: cookie.path || '/',
      expires: cookie.expires,
      httpOnly: cookie.httpOnly || false,
      secure: cookie.secure !== false,
      sameSite: cookie.sameSite || 'Lax',
    };
  }
}

/**
 * Utility function to format cookies for logging (without values)
 */
export function formatCookiesForLogging(cookies: LinkedInCookie[]): any[] {
  return cookies.map(cookie => ({
    name: cookie.name,
    domain: cookie.domain,
    expires: cookie.expires ? new Date(cookie.expires * 1000).toISOString() : 'session',
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
  }));
}

/**
 * Validate LinkedIn cookie format
 */
export function validateLinkedInCookies(cookies: LinkedInCookie[]): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!cookies || cookies.length === 0) {
    errors.push('No cookies provided');
    return { valid: false, errors, warnings };
  }

  const cookieNames = new Set();
  const essential = ['li_at'];

  for (const cookie of cookies) {
    // Check for required fields
    if (!cookie.name) errors.push('Cookie missing name');
    if (!cookie.value) errors.push(`Cookie ${cookie.name} missing value`);
    if (!cookie.domain) warnings.push(`Cookie ${cookie.name} missing domain`);

    // Check for duplicates
    if (cookieNames.has(cookie.name)) {
      warnings.push(`Duplicate cookie: ${cookie.name}`);
    }
    cookieNames.add(cookie.name);

    // Check domain validity
    if (cookie.domain && !cookie.domain.includes('linkedin.com')) {
      warnings.push(`Cookie ${cookie.name} has non-LinkedIn domain: ${cookie.domain}`);
    }
  }

  // Check for essential cookies
  const hasEssential = essential.some(name => cookieNames.has(name));
  if (!hasEssential) {
    errors.push('Missing essential authentication cookie (li_at)');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}