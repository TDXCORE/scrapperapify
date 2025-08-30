import { SelectorMap } from '../types/index.js';

/**
 * LinkedIn selector configurations with fallbacks
 * These selectors are designed to be robust against LinkedIn's frequent UI changes
 */

export const PROFILE_SELECTORS: SelectorMap = {
  profile_name: {
    primary: 'h1.text-heading-xlarge',
    fallbacks: [
      '.pv-text-details__left-panel h1',
      '[data-test-id="profile-name"]',
      '.pv-top-card .pv-top-card--list li:first-child',
      '.ph5 h1',
      '.pv-profile-section h1'
    ]
  },
  
  followers_count: {
    primary: 'a[href*="followers"] span.t-bold',
    fallbacks: [
      '.pv-top-card--list-bullet span.t-bold',
      '[data-test-id="followers-count"]',
      'a[href*="/followers/"] .t-bold',
      '.pv-top-card--list .link-without-visited-state span'
    ]
  },
  
  connections_count: {
    primary: 'a[href*="connections"] span.t-bold',
    fallbacks: [
      '.pv-top-card--list span.t-bold',
      '[data-test-id="connections-count"]',
      'a[href*="/connections/"] .t-bold',
      '.pv-top-card--list-bullet li:last-child span'
    ]
  }
};

export const ACTIVITY_SELECTORS: SelectorMap = {
  activity_cards: {
    primary: '.feed-shared-update-v2',
    fallbacks: [
      '.feed-shared-update-v2__content',
      '[data-test-id="update-components-actor"]',
      '.feed-shared-update-v2--minimal-padding',
      '.scaffold-finite-scroll__content > div'
    ],
    multiple: true
  },
  
  post_permalink: {
    primary: '.feed-shared-update-v2__content-wrapper a[href*="/posts/"]',
    fallbacks: [
      'a[href*="/activity-"]',
      '[data-test-id="update-components-actor"] a[href*="/posts/"]',
      '.feed-shared-update-v2 a[href*="/feed/update/"]',
      '.update-components-actor a'
    ],
    attribute: 'href'
  },
  
  post_text: {
    primary: '.feed-shared-update-v2__description-wrapper .break-words',
    fallbacks: [
      '.feed-shared-text .break-words',
      '.update-components-text .break-words',
      '[data-test-id="update-components-text"] .break-words',
      '.feed-shared-update-v2__description .break-words'
    ]
  },
  
  reaction_count: {
    primary: '.social-counts-reactions__count',
    fallbacks: [
      '[data-test-id="social-action-counts-reactions"] .social-counts-reactions__count',
      '.feed-shared-social-action-bar__reaction-count',
      '.social-counts-reactions .social-counts-reactions__count',
      'button[aria-label*="reaction"] span'
    ]
  },
  
  comment_count: {
    primary: '.social-counts-comments .social-counts-comments__count',
    fallbacks: [
      '[data-test-id="social-action-counts-comments"] span',
      '.feed-shared-social-action-bar__comment-count',
      'button[aria-label*="comment"] span',
      '.social-counts-comments span'
    ]
  },
  
  share_count: {
    primary: '.social-counts-shares .social-counts-shares__count',
    fallbacks: [
      '[data-test-id="social-action-counts-shares"] span',
      'button[aria-label*="repost"] span',
      '.social-counts-shares span'
    ]
  },
  
  published_date: {
    primary: '.feed-shared-actor__sub-description time',
    fallbacks: [
      '.feed-shared-actor time',
      '[data-test-id="feed-shared-actor"] time',
      '.update-components-actor time',
      '.feed-shared-update-v2__description-wrapper time'
    ]
  },
  
  media_images: {
    primary: '.feed-shared-update-v2__content img[src*="media"]',
    fallbacks: [
      '.update-components-image img',
      '.feed-shared-image img',
      '.media-entity img',
      '.feed-shared-update-v2 img[src*="dms/"]'
    ],
    attribute: 'src',
    multiple: true
  },
  
  media_videos: {
    primary: '.feed-shared-update-v2__content video source',
    fallbacks: [
      '.update-components-video source',
      '.feed-shared-video source',
      'video source',
      '.media-entity video source'
    ],
    attribute: 'src',
    multiple: true
  },
  
  external_link: {
    primary: '.feed-shared-external-url__meta a',
    fallbacks: [
      '.feed-shared-article a[href*="http"]',
      '.update-components-article a[href*="http"]',
      '.feed-shared-mini-update-v2 a[href*="http"]',
      'a[data-test-id="article-link"]'
    ],
    attribute: 'href'
  }
};

export const NEWSLETTER_SELECTORS: SelectorMap = {
  newsletter_cards: {
    primary: '.feed-shared-newsletter',
    fallbacks: [
      '[data-test-id="newsletter-card"]',
      '.newsletter-card',
      '.feed-shared-update-v2[data-test-id*="newsletter"]'
    ],
    multiple: true
  },
  
  newsletter_title: {
    primary: '.feed-shared-newsletter__title',
    fallbacks: [
      '.newsletter-card__title',
      '[data-test-id="newsletter-title"]',
      '.feed-shared-newsletter h3'
    ]
  },
  
  newsletter_link: {
    primary: '.feed-shared-newsletter__cta a',
    fallbacks: [
      '.newsletter-card a[href*="newsletter"]',
      '[data-test-id="newsletter-link"]',
      'a[href*="/newsletters/"]'
    ],
    attribute: 'href'
  }
};

export const EVENT_SELECTORS: SelectorMap = {
  event_cards: {
    primary: '.feed-shared-event',
    fallbacks: [
      '[data-test-id="event-card"]',
      '.event-card',
      '.feed-shared-update-v2[data-test-id*="event"]'
    ],
    multiple: true
  },
  
  event_title: {
    primary: '.feed-shared-event__title',
    fallbacks: [
      '.event-card__title',
      '[data-test-id="event-title"]',
      '.feed-shared-event h3'
    ]
  },
  
  event_link: {
    primary: '.feed-shared-event__cta a',
    fallbacks: [
      '.event-card a[href*="event"]',
      '[data-test-id="event-link"]',
      'a[href*="/events/"]'
    ],
    attribute: 'href'
  },
  
  event_date: {
    primary: '.feed-shared-event__date',
    fallbacks: [
      '.event-card__date',
      '[data-test-id="event-date"]',
      '.feed-shared-event time'
    ]
  }
};

export const COMMON_NAVIGATION_SELECTORS: SelectorMap = {
  primary_nav: {
    primary: 'nav[aria-label="Primary Navigation"]',
    fallbacks: [
      '.global-nav__nav',
      '[data-test-id="primary-navigation"]',
      '.global-nav'
    ]
  },
  
  profile_menu: {
    primary: '.global-nav__me',
    fallbacks: [
      '[data-test-id="nav-me-menu"]',
      '.global-nav__primary-item--me',
      'button[aria-label*="View profile"]'
    ]
  },
  
  search_bar: {
    primary: '.search-global-typeahead__input',
    fallbacks: [
      'input[placeholder*="Search"]',
      '[data-test-id="search-input"]',
      '.search-typeahead-v2__input'
    ]
  }
};

export const ERROR_INDICATORS: SelectorMap = {
  rate_limit: {
    primary: '[data-test-id="rate-limit-warning"]',
    fallbacks: [
      '.rate-limit-message',
      'div[role="alert"]',
      '.alert-banner'
    ]
  },
  
  login_required: {
    primary: '.login-form',
    fallbacks: [
      '[data-test-id="sign-in-form"]',
      '.auth-wall',
      'form[name="login"]'
    ]
  },
  
  access_denied: {
    primary: '.access-denied',
    fallbacks: [
      '[data-test-id="access-denied"]',
      '.permission-error',
      'div[role="alert"][aria-label*="access"]'
    ]
  }
};

/**
 * Get selectors for specific item type
 */
export function getSelectorsForType(itemType: string): SelectorMap {
  switch (itemType) {
    case 'newsletter':
      return { ...ACTIVITY_SELECTORS, ...NEWSLETTER_SELECTORS };
    case 'event':
      return { ...ACTIVITY_SELECTORS, ...EVENT_SELECTORS };
    case 'post':
    default:
      return ACTIVITY_SELECTORS;
  }
}

/**
 * Get all possible selectors for an element as a flat array
 */
export function getFlatSelectors(selectorConfig: SelectorMap, key: string): string[] {
  const config = selectorConfig[key];
  if (!config) return [];
  
  return [config.primary, ...config.fallbacks];
}

/**
 * Validate if page has required navigation elements
 */
export function getNavigationValidationSelectors(): string[] {
  return getFlatSelectors(COMMON_NAVIGATION_SELECTORS, 'primary_nav');
}

/**
 * Get error detection selectors
 */
export function getErrorDetectionSelectors(): string[] {
  const selectors: string[] = [];
  
  for (const [, config] of Object.entries(ERROR_INDICATORS)) {
    selectors.push(config.primary, ...config.fallbacks);
  }
  
  return selectors;
}