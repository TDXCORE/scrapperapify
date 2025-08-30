import ExcelJS from 'exceljs';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { logger } from './logger.js';
import { LinkedInItem } from '../types/index.js';

/**
 * Export LinkedIn data to Excel format
 */
export async function exportToExcel(
  data: LinkedInItem[],
  filename: string = 'linkedin_export.xlsx',
  outputPath: string = './storage/outputs/'
): Promise<string> {
  try {
    logger.info('Starting Excel export', {
      itemCount: data.length,
      filename,
      outputPath,
    });

    // Ensure output directory exists
    mkdirSync(outputPath, { recursive: true });

    // Create new workbook
    const workbook = new ExcelJS.Workbook();
    
    // Set workbook properties
    workbook.creator = 'LinkedIn Scraper';
    workbook.lastModifiedBy = 'LinkedIn Scraper';
    workbook.created = new Date();
    workbook.modified = new Date();

    // Create worksheet
    const worksheet = workbook.addWorksheet('LinkedIn Data', {
      properties: {
        tabColor: { argb: '0072B1' }, // LinkedIn blue
      }
    });

    // Define columns with proper formatting
    setupWorksheetColumns(worksheet);

    // Add data rows
    await addDataRows(worksheet, data);

    // Apply formatting
    applyWorksheetFormatting(worksheet, data.length);

    // Save the workbook
    const fullPath = `${outputPath}/${filename}`;
    await workbook.xlsx.writeFile(fullPath);

    logger.info('Excel export completed successfully', {
      fullPath,
      itemCount: data.length,
      fileSize: await getFileSize(fullPath),
    });

    return fullPath;

  } catch (error) {
    logger.error('Excel export failed', {
      error: (error as Error).message,
      filename,
      itemCount: data.length,
    });
    throw new Error(`Excel export failed: ${(error as Error).message}`);
  }
}

/**
 * Set up worksheet columns with proper headers and widths
 */
function setupWorksheetColumns(worksheet: ExcelJS.Worksheet): void {
  worksheet.columns = [
    { 
      header: 'Profile Name', 
      key: 'profile_name', 
      width: 25,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Profile URL', 
      key: 'profile_url', 
      width: 40,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Followers', 
      key: 'followers_count', 
      width: 12,
      style: { numFmt: '#,##0' }
    },
    { 
      header: 'Connections', 
      key: 'connections_count', 
      width: 15,
      style: { alignment: { horizontal: 'center' } }
    },
    { 
      header: 'Item Type', 
      key: 'item_type', 
      width: 12,
      style: { alignment: { horizontal: 'center' } }
    },
    { 
      header: 'Item ID', 
      key: 'item_id', 
      width: 20,
      style: { font: { name: 'Consolas' } }
    },
    { 
      header: 'Item URL', 
      key: 'item_url', 
      width: 50,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Published At', 
      key: 'published_at', 
      width: 20,
      style: { numFmt: 'yyyy-mm-dd hh:mm:ss' }
    },
    { 
      header: 'Caption', 
      key: 'caption', 
      width: 60,
      style: { alignment: { wrapText: true, vertical: 'top' } }
    },
    { 
      header: 'Reactions', 
      key: 'reaction_count', 
      width: 12,
      style: { numFmt: '#,##0', alignment: { horizontal: 'center' } }
    },
    { 
      header: 'Comments', 
      key: 'comment_count', 
      width: 12,
      style: { numFmt: '#,##0', alignment: { horizontal: 'center' } }
    },
    { 
      header: 'Shares', 
      key: 'share_count', 
      width: 12,
      style: { numFmt: '#,##0', alignment: { horizontal: 'center' } }
    },
    { 
      header: 'Media Types', 
      key: 'media_types', 
      width: 20,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Media URLs (Public)', 
      key: 'media_urls_public', 
      width: 40,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'External Link', 
      key: 'external_link_url', 
      width: 40,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Hashtags', 
      key: 'hashtags', 
      width: 30,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Mentions', 
      key: 'mentions', 
      width: 25,
      style: { alignment: { wrapText: true } }
    },
    { 
      header: 'Language', 
      key: 'language', 
      width: 10,
      style: { alignment: { horizontal: 'center' } }
    },
    { 
      header: 'Visibility Notes', 
      key: 'visibility_notes', 
      width: 30,
      style: { alignment: { wrapText: true } }
    }
  ];
}

/**
 * Add data rows to worksheet with proper formatting
 */
async function addDataRows(worksheet: ExcelJS.Worksheet, data: LinkedInItem[]): Promise<void> {
  for (const item of data) {
    const row = worksheet.addRow({
      profile_name: item.profile_name || '',
      profile_url: item.profile_url || '',
      followers_count: item.followers_count,
      connections_count: formatConnectionsCount(item.connections_count),
      item_type: item.item_type || '',
      item_id: item.item_id || '',
      item_url: item.item_url || '',
      published_at: formatDate(item.published_at),
      caption: item.caption || '',
      reaction_count: item.reaction_count,
      comment_count: item.comment_count,
      share_count: item.share_count,
      media_types: formatArrayAsString(item.media_types),
      media_urls_public: formatArrayAsString(item.media_urls_public),
      external_link_url: item.external_link_url || '',
      hashtags: formatArrayAsString(item.hashtags),
      mentions: formatArrayAsString(item.mentions),
      language: item.language || '',
      visibility_notes: item.visibility_notes || '',
    });

    // Apply conditional formatting based on item type
    applyItemTypeFormatting(row, item.item_type);
  }
}

/**
 * Apply formatting to the worksheet
 */
function applyWorksheetFormatting(worksheet: ExcelJS.Worksheet, dataRowCount: number): void {
  // Header row formatting
  const headerRow = worksheet.getRow(1);
  headerRow.height = 30;
  headerRow.font = { 
    bold: true, 
    color: { argb: 'FFFFFF' },
    size: 11
  };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: '0072B1' } // LinkedIn blue
  };
  headerRow.alignment = { 
    horizontal: 'center', 
    vertical: 'middle',
    wrapText: true
  };
  headerRow.border = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' }
  };

  // Data rows formatting
  for (let i = 2; i <= dataRowCount + 1; i++) {
    const row = worksheet.getRow(i);
    row.height = 40; // Minimum height for readability
    
    // Alternating row colors
    if (i % 2 === 0) {
      row.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'F8F9FA' }
      };
    }

    // Add borders
    row.border = {
      top: { style: 'thin', color: { argb: 'E0E0E0' } },
      left: { style: 'thin', color: { argb: 'E0E0E0' } },
      bottom: { style: 'thin', color: { argb: 'E0E0E0' } },
      right: { style: 'thin', color: { argb: 'E0E0E0' } }
    };
  }

  // Auto-filter
  worksheet.autoFilter = {
    from: 'A1',
    to: `S${dataRowCount + 1}`
  };

  // Freeze header row
  worksheet.views = [
    { state: 'frozen', ySplit: 1 }
  ];
}

/**
 * Apply formatting based on item type
 */
function applyItemTypeFormatting(row: ExcelJS.Row, itemType: string): void {
  const itemTypeCell = row.getCell('item_type');
  
  switch (itemType) {
    case 'post':
      itemTypeCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '28A745' } // Green
      };
      itemTypeCell.font = { color: { argb: 'FFFFFF' }, bold: true };
      break;
    case 'newsletter':
      itemTypeCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFC107' } // Yellow
      };
      itemTypeCell.font = { color: { argb: '000000' }, bold: true };
      break;
    case 'event':
      itemTypeCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'DC3545' } // Red
      };
      itemTypeCell.font = { color: { argb: 'FFFFFF' }, bold: true };
      break;
  }
  
  itemTypeCell.alignment = { horizontal: 'center', vertical: 'middle' };
}

/**
 * Format connections count for display
 */
function formatConnectionsCount(count: string | number | null): string {
  if (count === null || count === undefined) return '';
  if (typeof count === 'string') return count;
  return count.toLocaleString();
}

/**
 * Format date for Excel
 */
function formatDate(dateString: string): Date | string {
  if (!dateString) return '';
  
  try {
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? dateString : date;
  } catch {
    return dateString;
  }
}

/**
 * Format array as comma-separated string
 */
function formatArrayAsString(arr: string[]): string {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return arr.join(', ');
}

/**
 * Get file size for logging
 */
async function getFileSize(filePath: string): Promise<string> {
  try {
    const { stat } = await import('fs/promises');
    const stats = await stat(filePath);
    const bytes = stats.size;
    
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  } catch {
    return 'Unknown';
  }
}

/**
 * Export data to CSV format (alternative export option)
 */
export async function exportToCSV(
  data: LinkedInItem[],
  filename: string = 'linkedin_export.csv',
  outputPath: string = './storage/outputs/'
): Promise<string> {
  try {
    logger.info('Starting CSV export', {
      itemCount: data.length,
      filename,
    });

    // Ensure output directory exists
    mkdirSync(outputPath, { recursive: true });

    // Create CSV header
    const headers = [
      'Profile Name',
      'Profile URL', 
      'Followers',
      'Connections',
      'Item Type',
      'Item ID',
      'Item URL',
      'Published At',
      'Caption',
      'Reactions',
      'Comments',
      'Shares',
      'Media Types',
      'Media URLs (Public)',
      'External Link',
      'Hashtags',
      'Mentions',
      'Language',
      'Visibility Notes'
    ];

    // Convert data to CSV rows
    const csvRows = [
      headers.join(','),
      ...data.map(item => [
        escapeCSV(item.profile_name),
        escapeCSV(item.profile_url),
        item.followers_count || '',
        formatConnectionsCount(item.connections_count),
        escapeCSV(item.item_type),
        escapeCSV(item.item_id),
        escapeCSV(item.item_url),
        item.published_at || '',
        escapeCSV(item.caption),
        item.reaction_count || '',
        item.comment_count || '',
        item.share_count || '',
        escapeCSV(formatArrayAsString(item.media_types)),
        escapeCSV(formatArrayAsString(item.media_urls_public)),
        escapeCSV(item.external_link_url),
        escapeCSV(formatArrayAsString(item.hashtags)),
        escapeCSV(formatArrayAsString(item.mentions)),
        escapeCSV(item.language),
        escapeCSV(item.visibility_notes)
      ].join(','))
    ];

    // Write CSV file
    const fullPath = `${outputPath}/${filename}`;
    const csvContent = csvRows.join('\n');
    writeFileSync(fullPath, csvContent, 'utf-8');

    logger.info('CSV export completed successfully', {
      fullPath,
      itemCount: data.length,
    });

    return fullPath;

  } catch (error) {
    logger.error('CSV export failed', {
      error: (error as Error).message,
      filename,
      itemCount: data.length,
    });
    throw new Error(`CSV export failed: ${(error as Error).message}`);
  }
}

/**
 * Escape CSV values
 */
function escapeCSV(value: string | null | undefined): string {
  if (!value) return '';
  
  // If the value contains comma, quote, or newline, wrap in quotes and escape quotes
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  
  return value;
}

/**
 * Create summary statistics sheet
 */
export async function addSummarySheet(
  workbook: ExcelJS.Workbook,
  data: LinkedInItem[]
): Promise<void> {
  const summarySheet = workbook.addWorksheet('Summary', {
    properties: {
      tabColor: { argb: '28A745' },
    }
  });

  // Calculate statistics
  const stats = calculateStatistics(data);

  // Add summary data
  summarySheet.addRow(['LinkedIn Data Export Summary']);
  summarySheet.addRow(['Generated on:', new Date().toLocaleString()]);
  summarySheet.addRow([]);
  
  summarySheet.addRow(['Total Items:', stats.totalItems]);
  summarySheet.addRow(['Posts:', stats.posts]);
  summarySheet.addRow(['Newsletters:', stats.newsletters]);
  summarySheet.addRow(['Events:', stats.events]);
  summarySheet.addRow([]);
  
  summarySheet.addRow(['Total Reactions:', stats.totalReactions]);
  summarySheet.addRow(['Total Comments:', stats.totalComments]);
  summarySheet.addRow(['Total Shares:', stats.totalShares]);
  summarySheet.addRow([]);
  
  summarySheet.addRow(['Average Reactions per Item:', Math.round(stats.avgReactions)]);
  summarySheet.addRow(['Average Comments per Item:', Math.round(stats.avgComments)]);
  summarySheet.addRow(['Date Range:', `${stats.dateRange.from} to ${stats.dateRange.to}`]);

  // Format summary sheet
  summarySheet.getColumn(1).width = 25;
  summarySheet.getColumn(2).width = 20;
  
  const titleRow = summarySheet.getRow(1);
  titleRow.font = { size: 16, bold: true };
  titleRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: '0072B1' }
  };
}

/**
 * Calculate summary statistics
 */
function calculateStatistics(data: LinkedInItem[]): {
  totalItems: number;
  posts: number;
  newsletters: number;
  events: number;
  totalReactions: number;
  totalComments: number;
  totalShares: number;
  avgReactions: number;
  avgComments: number;
  dateRange: { from: string; to: string };
} {
  const stats = {
    totalItems: data.length,
    posts: data.filter(item => item.item_type === 'post').length,
    newsletters: data.filter(item => item.item_type === 'newsletter').length,
    events: data.filter(item => item.item_type === 'event').length,
    totalReactions: data.reduce((sum, item) => sum + (item.reaction_count || 0), 0),
    totalComments: data.reduce((sum, item) => sum + (item.comment_count || 0), 0),
    totalShares: data.reduce((sum, item) => sum + (item.share_count || 0), 0),
    avgReactions: 0,
    avgComments: 0,
    dateRange: { from: '', to: '' }
  };

  stats.avgReactions = stats.totalReactions / Math.max(stats.totalItems, 1);
  stats.avgComments = stats.totalComments / Math.max(stats.totalItems, 1);

  // Calculate date range
  const dates = data
    .map(item => new Date(item.published_at))
    .filter(date => !isNaN(date.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  if (dates.length > 0) {
    stats.dateRange.from = dates[0].toLocaleDateString();
    stats.dateRange.to = dates[dates.length - 1].toLocaleDateString();
  }

  return stats;
}