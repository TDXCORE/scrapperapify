import { Page } from 'playwright';
import { logger, logAuthentication, logSession, logError } from './logger.js';
import { AuthenticationError, SessionState, LinkedInCookie } from '../types/index.js';
import { randomDelay } from './utils.js';
import { CookieAuthManager } from './cookies.js';

export class SessionManager {
  private sessionState: SessionState = {
    isAuthenticated: false,
    lastValidation: new Date(0),
    loginAttempts: 0,
    errorCount: 0,
  };

  private maxLoginAttempts = 3;
  private sessionValidationInterval = 300000; // 5 minutes
  private maxErrorCount = 5;
  private cookieAuthManager?: CookieAuthManager;

  constructor(cookies?: LinkedInCookie[], userAgent?: string) {
    if (cookies && cookies.length > 0) {
      this.cookieAuthManager = new CookieAuthManager(cookies, userAgent);
      logger.info('SessionManager initialized with cookie authentication', {
        cookieCount: cookies.length,
        hasUserAgent: !!userAgent,
      });
    }
  }

  /**
   * Authenticate with LinkedIn using credentials
   */
  async authenticateLinkedIn(
    page: Page,
    email: string,
    password: string
  ): Promise<boolean> {
    try {
      this.sessionState.loginAttempts++;
      logSession('authentication_attempt', {
        attempt: this.sessionState.loginAttempts,
        maxAttempts: this.maxLoginAttempts,
      });

      if (this.sessionState.loginAttempts > this.maxLoginAttempts) {
        throw new AuthenticationError(
          `Maximum login attempts (${this.maxLoginAttempts}) exceeded`
        );
      }

      // Navigate to login page
      logger.info('Navigating to LinkedIn login page');
      await page.goto('https://www.linkedin.com/login', {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      await randomDelay(2000, 4000);

      // Check if already logged in
      if (await this.isAlreadyLoggedIn(page)) {
        logger.info('Already authenticated with LinkedIn');
        this.sessionState.isAuthenticated = true;
        this.sessionState.lastValidation = new Date();
        logAuthentication(true, { reason: 'already_logged_in' });
        return true;
      }

      // Fill login form with human-like behavior
      await this.fillLoginForm(page, email, password);

      // Submit form and wait for redirect
      await this.submitLoginForm(page);

      // Validate successful login
      const isAuthenticated = await this.validateAuthentication(page);

      if (isAuthenticated) {
        this.sessionState.isAuthenticated = true;
        this.sessionState.lastValidation = new Date();
        this.sessionState.loginAttempts = 0; // Reset on success
        logAuthentication(true);
        return true;
      } else {
        logAuthentication(false, { attempt: this.sessionState.loginAttempts });
        return false;
      }
    } catch (error) {
      this.sessionState.errorCount++;
      logError(error as Error, { context: 'authentication' });
      
      if (error instanceof AuthenticationError) {
        throw error;
      }
      
      throw new AuthenticationError(
        `Login failed: ${(error as Error).message}`
      );
    }
  }

  /**
   * Check if user is already logged in
   */
  private async isAlreadyLoggedIn(page: Page): Promise<boolean> {
    try {
      // Check for elements that indicate logged-in state
      const loggedInSelectors = [
        'nav[aria-label="Primary Navigation"]',
        '.global-nav__me',
        '[data-test-id="nav-me-menu"]',
        '.feed-identity-module',
      ];

      for (const selector of loggedInSelectors) {
        const element = await page.locator(selector).first();
        if (await element.isVisible({ timeout: 3000 })) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Fill login form with human-like typing
   */
  private async fillLoginForm(page: Page, email: string, password: string): Promise<void> {
    logger.info('Filling login credentials');

    // Wait for form elements
    const emailInput = page.locator('input[name="session_key"], input[id="username"]');
    const passwordInput = page.locator('input[name="session_password"], input[id="password"]');

    await emailInput.waitFor({ timeout: 10000 });
    await passwordInput.waitFor({ timeout: 10000 });

    // Clear and type email with human-like behavior
    await emailInput.click();
    await randomDelay(500, 1000);
    await emailInput.fill(''); // Clear first
    await emailInput.type(email, { delay: 100 });
    await randomDelay(1000, 2000);

    // Clear and type password
    await passwordInput.click();
    await randomDelay(500, 1000);
    await passwordInput.fill(''); // Clear first
    await passwordInput.type(password, { delay: 120 });
    await randomDelay(1000, 2000);
  }

  /**
   * Submit login form and handle potential challenges
   */
  private async submitLoginForm(page: Page): Promise<void> {
    logger.info('Submitting login form');

    // Find and click login button
    const loginButton = page.locator(
      'button[type="submit"], button[data-test-id="sign-in-form__submit-btn"], .login__form_action_container button'
    ).first();

    await loginButton.click();

    // Wait for navigation or challenge
    await randomDelay(3000, 5000);

    // Handle potential security challenges
    await this.handleSecurityChallenges(page);
  }

  /**
   * Handle LinkedIn security challenges (CAPTCHA, email verification, etc.)
   */
  private async handleSecurityChallenges(page: Page): Promise<void> {
    const currentUrl = page.url();

    // Check for email challenge
    if (currentUrl.includes('/challenge/')) {
      logger.warn('LinkedIn security challenge detected');
      throw new AuthenticationError(
        'LinkedIn security challenge detected. Please log in manually first to clear challenges.'
      );
    }

    // Check for CAPTCHA
    const captchaSelectors = [
      '[data-test-id="captcha-internal"]',
      '.captcha-container',
      '#captcha',
    ];

    for (const selector of captchaSelectors) {
      const captcha = page.locator(selector);
      if (await captcha.isVisible({ timeout: 2000 })) {
        logger.warn('CAPTCHA challenge detected');
        throw new AuthenticationError(
          'CAPTCHA challenge detected. Please solve it manually or try again later.'
        );
      }
    }
  }

  /**
   * Validate successful authentication
   */
  async validateAuthentication(page: Page): Promise<boolean> {
    try {
      // Wait for redirect to feed or profile
      await page.waitForURL(
        /linkedin\.com\/(feed\/|in\/|company\/|school\/)/,
        { timeout: 15000 }
      );

      // Additional validation - check for navigation elements
      const navElements = [
        'nav[aria-label="Primary Navigation"]',
        '.global-nav__me',
        '[data-test-id="nav-me-menu"]',
      ];

      for (const selector of navElements) {
        const element = page.locator(selector);
        if (await element.isVisible({ timeout: 5000 })) {
          return true;
        }
      }

      return false;
    } catch (error) {
      logger.warn('Authentication validation failed', { error: (error as Error).message });
      return false;
    }
  }

  /**
   * Check if current session is valid
   */
  async isSessionValid(page: Page): Promise<boolean> {
    const now = new Date();
    const timeSinceLastValidation = now.getTime() - this.sessionState.lastValidation.getTime();

    // If recently validated, trust the cached state
    if (timeSinceLastValidation < this.sessionValidationInterval && this.sessionState.isAuthenticated) {
      return true;
    }

    // Perform fresh validation
    try {
      const isValid = await this.validateAuthentication(page);
      this.sessionState.isAuthenticated = isValid;
      this.sessionState.lastValidation = now;
      
      logSession('validation', {
        isValid,
        lastValidation: this.sessionState.lastValidation,
      });
      
      return isValid;
    } catch (error) {
      logError(error as Error, { context: 'session_validation' });
      this.sessionState.isAuthenticated = false;
      return false;
    }
  }

  /**
   * Refresh session if needed - supports both cookie and credential auth
   */
  async ensureAuthenticated(
    page: Page,
    email?: string,
    password?: string
  ): Promise<void> {
    // If using cookie authentication
    if (this.cookieAuthManager) {
      if (!(await this.isSessionValid(page))) {
        logger.info('Session invalid, re-injecting cookies');
        await this.cookieAuthManager.injectCookies(page);
        
        // Validate cookie authentication
        const isValid = await this.cookieAuthManager.validateAuthentication(page);
        if (!isValid) {
          throw new AuthenticationError('Cookie authentication failed - cookies may be expired or invalid');
        }
        
        this.sessionState.isAuthenticated = true;
        this.sessionState.lastValidation = new Date();
        logAuthentication(true, { method: 'cookies' });
      }
      return;
    }

    // If using credential authentication (fallback)
    if (!email || !password) {
      throw new AuthenticationError('No authentication method available - provide either cookies or credentials');
    }

    if (!(await this.isSessionValid(page))) {
      logger.info('Session invalid, re-authenticating with credentials');
      const success = await this.authenticateLinkedIn(page, email, password);
      
      if (!success) {
        throw new AuthenticationError('Failed to re-authenticate session');
      }
    }
  }

  /**
   * Get current session state
   */
  getSessionState(): SessionState {
    return { ...this.sessionState };
  }

  /**
   * Reset session state (for error recovery)
   */
  resetSession(): void {
    this.sessionState = {
      isAuthenticated: false,
      lastValidation: new Date(0),
      loginAttempts: 0,
      errorCount: 0,
    };
    logSession('reset', {});
  }

  /**
   * Check if session should be considered failed
   */
  shouldAbortSession(): boolean {
    return (
      this.sessionState.loginAttempts >= this.maxLoginAttempts ||
      this.sessionState.errorCount >= this.maxErrorCount
    );
  }

  /**
   * Initialize authentication on first page load
   */
  async initializeAuthentication(page: Page, email?: string, password?: string): Promise<boolean> {
    try {
      // If using cookie authentication
      if (this.cookieAuthManager) {
        logger.info('Initializing cookie-based authentication');
        
        // Inject cookies and validate
        await this.cookieAuthManager.injectCookies(page);
        const isValid = await this.cookieAuthManager.validateAuthentication(page);
        
        if (isValid) {
          this.sessionState.isAuthenticated = true;
          this.sessionState.lastValidation = new Date();
          logAuthentication(true, { method: 'cookies', stage: 'initialization' });
          return true;
        } else {
          logAuthentication(false, { method: 'cookies', reason: 'validation_failed' });
          return false;
        }
      }

      // If using credential authentication
      if (email && password) {
        logger.info('Initializing credential-based authentication');
        return await this.authenticateLinkedIn(page, email, password);
      }

      throw new AuthenticationError('No authentication method provided');

    } catch (error) {
      logError(error as Error, { context: 'authentication_initialization' });
      return false;
    }
  }

  /**
   * Get cookie auth manager for external use
   */
  getCookieAuthManager(): CookieAuthManager | undefined {
    return this.cookieAuthManager;
  }

  /**
   * Check if using cookie authentication
   */
  isUsingCookieAuth(): boolean {
    return !!this.cookieAuthManager;
  }
}