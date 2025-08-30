/**
 * Cookie extraction utility for LinkedIn
 * This utility helps users extract cookies from their browser for use with the scraper
 */

export const COOKIE_EXTRACTION_GUIDE = {
  chrome: {
    steps: [
      '1. Open Chrome and navigate to https://www.linkedin.com',
      '2. Make sure you are logged in to your LinkedIn account',
      '3. Press F12 to open Developer Tools',
      '4. Go to the "Application" tab',
      '5. In the left sidebar, expand "Cookies"',
      '6. Click on "https://www.linkedin.com"',
      '7. Look for these essential cookies: li_at, JSESSIONID, li_rm',
      '8. Copy the cookie data using the export script below'
    ],
    script: `
// LinkedIn Cookie Extractor Script
// Run this in Chrome DevTools Console while on linkedin.com
(function() {
  const cookies = document.cookie.split(';').map(cookie => {
    const [name, value] = cookie.trim().split('=');
    return {
      name: name,
      value: value,
      domain: '.linkedin.com',
      path: '/',
      secure: true,
      httpOnly: false,
      sameSite: 'Lax'
    };
  }).filter(cookie => cookie.name && cookie.value);
  
  console.log('LinkedIn Cookies (Copy this JSON):');
  console.log(JSON.stringify(cookies, null, 2));
  
  // Also create a simplified version
  const essential = cookies.filter(c => 
    ['li_at', 'JSESSIONID', 'li_rm', 'liap', 'lms_ads'].includes(c.name)
  );
  
  console.log('\\n\\nEssential Cookies Only:');
  console.log(JSON.stringify(essential, null, 2));
  
  return cookies;
})();
    `
  },
  
  firefox: {
    steps: [
      '1. Open Firefox and navigate to https://www.linkedin.com',
      '2. Make sure you are logged in to your LinkedIn account', 
      '3. Press F12 to open Developer Tools',
      '4. Go to the "Storage" tab',
      '5. In the left sidebar, expand "Cookies"',
      '6. Click on "https://www.linkedin.com"',
      '7. Look for essential cookies: li_at, JSESSIONID, li_rm',
      '8. Use the export script in Console tab'
    ]
  },

  extension: {
    name: 'EditThisCookie',
    steps: [
      '1. Install the "EditThisCookie" browser extension',
      '2. Navigate to https://www.linkedin.com and log in',
      '3. Click the EditThisCookie extension icon',
      '4. Click "Export" button',
      '5. Copy the JSON output',
      '6. Use this directly as cookiesJson input'
    ]
  }
};

export const ESSENTIAL_LINKEDIN_COOKIES = [
  {
    name: 'li_at',
    description: 'Authentication token - MOST IMPORTANT cookie',
    required: true,
    example: 'AQEDATw...(long token)',
  },
  {
    name: 'JSESSIONID',
    description: 'Session identifier',
    required: false,
    example: '"ajax:123456789"',
  },
  {
    name: 'li_rm',
    description: 'Remember me token',
    required: false,
    example: 'AQH123...',
  },
  {
    name: 'liap',
    description: 'LinkedIn app identifier',
    required: false,
    example: 'true',
  },
  {
    name: 'lms_ads',
    description: 'Marketing solutions',
    required: false,
    example: 'AQF123...',
  }
];

/**
 * Validate extracted cookies format
 */
export function validateExtractedCookies(cookieData: string): {
  valid: boolean;
  cookies: any[];
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  let cookies: any[] = [];

  try {
    // Try to parse JSON
    const parsed = JSON.parse(cookieData);
    
    if (Array.isArray(parsed)) {
      cookies = parsed;
    } else if (typeof parsed === 'object') {
      cookies = [parsed];
    } else {
      errors.push('Cookie data must be JSON array or object');
      return { valid: false, cookies: [], errors, warnings };
    }

    // Validate cookie structure
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i];
      
      if (!cookie.name) {
        errors.push(`Cookie ${i}: Missing 'name' field`);
      }
      
      if (!cookie.value) {
        errors.push(`Cookie ${i}: Missing 'value' field`);
      }
      
      if (!cookie.domain) {
        warnings.push(`Cookie ${i} (${cookie.name}): Missing 'domain' field, will default to .linkedin.com`);
      } else if (!cookie.domain.includes('linkedin.com')) {
        warnings.push(`Cookie ${i} (${cookie.name}): Domain '${cookie.domain}' is not LinkedIn`);
      }
    }

    // Check for essential cookies
    const cookieNames = cookies.map(c => c.name);
    const hasLiAt = cookieNames.includes('li_at');
    
    if (!hasLiAt) {
      errors.push('Missing essential cookie: li_at (authentication token)');
    }

    const essentialCount = ESSENTIAL_LINKEDIN_COOKIES
      .filter(ec => cookieNames.includes(ec.name))
      .length;

    if (essentialCount < 2) {
      warnings.push('Few essential cookies found - authentication might fail');
    }

    return {
      valid: errors.length === 0,
      cookies,
      errors,
      warnings
    };

  } catch (parseError) {
    errors.push(`Invalid JSON format: ${(parseError as Error).message}`);
    return { valid: false, cookies: [], errors, warnings };
  }
}

/**
 * Convert browser export format to our internal format
 */
export function convertBrowserCookies(browserCookies: any[]): any[] {
  return browserCookies.map(cookie => ({
    name: cookie.name,
    value: cookie.value,
    domain: cookie.domain || '.linkedin.com',
    path: cookie.path || '/',
    expires: cookie.expires || cookie.expirationDate,
    secure: cookie.secure !== false,
    httpOnly: cookie.httpOnly || false,
    sameSite: cookie.sameSite || 'Lax'
  }));
}

/**
 * Generate cookie extraction instructions
 */
export function generateExtractionInstructions(browser: 'chrome' | 'firefox' | 'extension' = 'chrome'): string {
  const guide = COOKIE_EXTRACTION_GUIDE[browser];
  
  let instructions = `# LinkedIn Cookie Extraction Guide (${browser.toUpperCase()})\n\n`;
  
  instructions += '## Steps:\n';
  guide.steps.forEach(step => {
    instructions += `${step}\n`;
  });
  
  if (guide.script) {
    instructions += '\n## Console Script:\n';
    instructions += '```javascript\n';
    instructions += guide.script;
    instructions += '\n```\n';
  }
  
  instructions += '\n## Essential Cookies to Look For:\n';
  ESSENTIAL_LINKEDIN_COOKIES.forEach(cookie => {
    const required = cookie.required ? ' (REQUIRED)' : ' (optional)';
    instructions += `- **${cookie.name}**${required}: ${cookie.description}\n`;
  });
  
  instructions += '\n## Usage in Scraper:\n';
  instructions += 'Once you have the cookies, use them in your input like this:\n\n';
  instructions += '```json\n';
  instructions += '{\n';
  instructions += '  "cookiesJson": "[your copied cookie JSON here]",\n';
  instructions += '  "startUrls": ["https://www.linkedin.com/in/example-profile/"],\n';
  instructions += '  "includeTypes": ["post", "newsletter", "event"]\n';
  instructions += '}\n';
  instructions += '```\n';
  
  return instructions;
}

/**
 * Cookie health checker
 */
export function checkCookieHealth(cookies: any[]): {
  health: 'good' | 'warning' | 'critical';
  issues: string[];
  recommendations: string[];
} {
  const issues: string[] = [];
  const recommendations: string[] = [];
  const cookieNames = cookies.map(c => c.name);
  
  // Check for authentication token
  if (!cookieNames.includes('li_at')) {
    issues.push('Missing li_at cookie - authentication will fail');
    recommendations.push('Extract cookies while logged into LinkedIn');
  }
  
  // Check expiration
  const now = Date.now();
  const expiredCookies = cookies.filter(c => 
    c.expires && (c.expires * 1000 < now)
  );
  
  if (expiredCookies.length > 0) {
    issues.push(`${expiredCookies.length} cookies are expired`);
    recommendations.push('Re-extract cookies from a fresh LinkedIn session');
  }
  
  // Check cookie count
  if (cookies.length < 5) {
    issues.push('Very few cookies - might indicate incomplete extraction');
    recommendations.push('Ensure you extract all cookies from linkedin.com domain');
  }
  
  // Check domains
  const nonLinkedInCookies = cookies.filter(c => 
    c.domain && !c.domain.includes('linkedin.com')
  );
  
  if (nonLinkedInCookies.length > 0) {
    issues.push(`${nonLinkedInCookies.length} cookies from non-LinkedIn domains`);
    recommendations.push('Filter cookies to only include linkedin.com domain');
  }
  
  // Determine health status
  let health: 'good' | 'warning' | 'critical' = 'good';
  
  if (issues.some(issue => issue.includes('li_at') || issue.includes('expired'))) {
    health = 'critical';
  } else if (issues.length > 0) {
    health = 'warning';
  }
  
  return { health, issues, recommendations };
}

/**
 * Example cookie configurations
 */
export const COOKIE_EXAMPLES = {
  minimal: {
    description: 'Minimal working cookie set - just the essentials',
    cookies: [
      {
        name: 'li_at',
        value: 'AQEDATwAAAGMxXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
        domain: '.linkedin.com',
        path: '/',
        secure: true,
        httpOnly: false,
        sameSite: 'Lax'
      }
    ]
  },
  
  complete: {
    description: 'Complete cookie set - all commonly needed cookies',
    cookies: [
      {
        name: 'li_at',
        value: 'AQEDATwAAAGMxXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
        domain: '.linkedin.com',
        path: '/',
        secure: true,
        httpOnly: false,
        sameSite: 'Lax'
      },
      {
        name: 'JSESSIONID',
        value: '"ajax:1234567890123456789"',
        domain: '.linkedin.com',
        path: '/',
        secure: true,
        httpOnly: false,
        sameSite: 'Lax'
      },
      {
        name: 'li_rm',
        value: 'AQHxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        domain: '.linkedin.com',
        path: '/',
        secure: true,
        httpOnly: false,
        sameSite: 'Lax'
      }
    ]
  }
};

export default {
  COOKIE_EXTRACTION_GUIDE,
  ESSENTIAL_LINKEDIN_COOKIES,
  validateExtractedCookies,
  convertBrowserCookies,
  generateExtractionInstructions,
  checkCookieHealth,
  COOKIE_EXAMPLES
};