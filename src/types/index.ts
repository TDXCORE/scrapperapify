import { z } from 'zod';

// Cookie interface for LinkedIn authentication
export interface LinkedInCookie {
  name: string;
  value: string;
  domain: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

// Input schema validation with cookie-based auth
export const InputSchema = z.object({
  // Authentication can be either credentials OR cookies (cookies preferred)
  credentials: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }).optional(),
  
  // Cookie-based authentication (preferred method)
  cookies: z.array(z.object({
    name: z.string(),
    value: z.string(),
    domain: z.string(),
    path: z.string().optional().default('/'),
    expires: z.number().optional(),
    httpOnly: z.boolean().optional().default(false),
    secure: z.boolean().optional().default(true),
    sameSite: z.enum(['Strict', 'Lax', 'None']).optional().default('Lax'),
  })).optional(),

  // Alternative: simplified cookie input as JSON string
  cookiesJson: z.string().optional(),

  // User agent (optional, will use provided or default)
  userAgent: z.string().optional(),
  startUrls: z.array(z.string().url()),
  includeTypes: z.array(z.enum(['post', 'newsletter', 'event'])).default(['post', 'newsletter', 'event']),
  maxItems: z.number().positive().default(50),
  maxPerType: z.object({
    post: z.number().positive().default(50),
    newsletter: z.number().positive().default(10),
    event: z.number().positive().default(10),
  }).optional(),
  dateRange: z.object({
    from: z.string().optional(),
    to: z.string().optional(),
  }).optional(),
  proxy: z.object({
    useApifyProxy: z.boolean().default(true),
    groups: z.array(z.string()).default(['RESIDENTIAL']),
  }).optional(),
  concurrency: z.number().positive().default(1),
  requestIntervalMs: z.object({
    min: z.number().positive().default(4000),
    max: z.number().positive().default(8000),
  }),
  scrollTimeoutMs: z.number().positive().default(10000),
  maxScrolls: z.number().positive().default(30),
  output: z.object({
    xlsx: z.boolean().default(true),
    xlsxFileName: z.string().default('linkedin_export.xlsx'),
  }),
  failOnMissingPublicData: z.boolean().default(false),
}).refine(
  (data) => data.credentials || data.cookies || data.cookiesJson,
  {
    message: "Either credentials, cookies, or cookiesJson must be provided for authentication",
    path: ["authentication"],
  }
);

export type InputType = z.infer<typeof InputSchema>;

// Profile metadata interface
export interface ProfileMeta {
  profile_name: string;
  profile_url: string;
  followers_count: number | null;
  connections_count: string | number | null;
  connections_visible: boolean;
}

// LinkedIn item interface (posts, newsletters, events)
export interface LinkedInItem extends ProfileMeta {
  item_type: 'post' | 'newsletter' | 'event';
  item_id: string | null;
  item_url: string;
  published_at: string;
  caption: string;
  reaction_count: number | null;
  comment_count: number | null;
  share_count: number | null;
  media_types: string[];
  media_urls_public: string[];
  external_link_url: string | null;
  hashtags: string[];
  mentions: string[];
  language: string | null;
  visibility_notes: string | null;
}

// Crawler context interfaces
export interface CrawlerContext {
  profileMeta?: ProfileMeta;
  itemCount: Record<string, number>;
  totalItems: number;
}

// Selector configuration
export interface SelectorConfig {
  primary: string;
  fallbacks: string[];
  attribute?: string;
  multiple?: boolean;
}

export interface SelectorMap {
  [key: string]: SelectorConfig;
}

// User data interface for request queue
export interface UserData {
  label: string;
  profileUrl?: string;
  itemType?: 'post' | 'newsletter' | 'event';
  profileMeta?: ProfileMeta;
}

// Session management interfaces
export interface SessionState {
  isAuthenticated: boolean;
  lastValidation: Date;
  loginAttempts: number;
  errorCount: number;
}

// Error types
export class LinkedInScraperError extends Error {
  constructor(
    message: string,
    public code: string,
    public recoverable: boolean = true
  ) {
    super(message);
    this.name = 'LinkedInScraperError';
  }
}

export class AuthenticationError extends LinkedInScraperError {
  constructor(message: string) {
    super(message, 'AUTH_ERROR', true);
  }
}

export class RateLimitError extends LinkedInScraperError {
  constructor(message: string) {
    super(message, 'RATE_LIMIT_ERROR', true);
  }
}

export class ScrapingError extends LinkedInScraperError {
  constructor(message: string, recoverable = true) {
    super(message, 'SCRAPING_ERROR', recoverable);
  }
}

// Export utility types
export type ItemType = 'post' | 'newsletter' | 'event';
export type MediaType = 'image' | 'video' | 'document' | 'gif';

// Validation schemas
export const ProfileMetaSchema = z.object({
  profile_name: z.string(),
  profile_url: z.string().url(),
  followers_count: z.number().nullable(),
  connections_count: z.union([z.string(), z.number()]).nullable(),
  connections_visible: z.boolean(),
});

export const LinkedInItemSchema = z.object({
  profile_name: z.string(),
  profile_url: z.string().url(),
  followers_count: z.number().nullable(),
  connections_count: z.union([z.string(), z.number()]).nullable(),
  item_type: z.enum(['post', 'newsletter', 'event']),
  item_id: z.string().nullable(),
  item_url: z.string().url(),
  published_at: z.string(),
  caption: z.string(),
  reaction_count: z.number().nullable(),
  comment_count: z.number().nullable(),
  share_count: z.number().nullable(),
  media_types: z.array(z.string()),
  media_urls_public: z.array(z.string().url()),
  external_link_url: z.string().url().nullable(),
  hashtags: z.array(z.string()),
  mentions: z.array(z.string()),
  language: z.string().nullable(),
  visibility_notes: z.string().nullable(),
});