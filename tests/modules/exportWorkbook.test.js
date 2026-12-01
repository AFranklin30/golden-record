'use strict';

const ExcelJS = require('exceljs');
const JSZip = require('jszip');
const {
  WORKSHEET_NAME,
  HEADER_FILL_COLOR,
  EVEN_ROW_FILL_COLOR,
  ODD_ROW_FILL_COLOR,
  getExportColumns,
  buildFanExportXlsxBuffer,
} = require('../../src/modules/exportWorkbook');

describe('exportWorkbook', () => {
  test('produces a styled, customer-ready xlsx buffer that round-trips cleanly through ExcelJS', async () => {
    const records = [
      {
        fan_id: 'dfa34496-fb1d-4afa-aa2b-27357e4bfbe2',
        name: 'robert adler',
        email: 'robert.adler.1@example.com',
        dob: '1972-01-15',
        zip: '02108',
        guardian_email: '',
        review_status: 'pending',
        confidence_score: '0.300',
        signals_matched: 'name_plus_dob',
        merged_from: '',
        matched_with_fan_id: 'a0cf65b5-8484-4299-8425-964b67aa0ffc',
      },
      {
        fan_id: 'cff1706d-3b2f-47dd-98dc-37da2ba9966b',
        name: 'theo jordan',
        email: 'theo.jordan.2@example.com',
        dob: '1976-07-17',
        zip: '60601',
        guardian_email: 'parent.jordan@example.com',
        review_status: 'confirmed',
        confidence_score: '0.825',
        signals_matched: 'email; name_plus_dob',
        merged_from: '80f595e1-e557-4bb2-a9f7-1189c1f94985',
        matched_with_fan_id: '80f595e1-e557-4bb2-a9f7-1189c1f94985',
      },
    ];

    const buffer = await buildFanExportXlsxBuffer(records, { includeReviewColumns: true });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    // XLSX files are ZIP archives starting with PK\x03\x04
    expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK');

    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(buffer);

    const sheet = loaded.getWorksheet(WORKSHEET_NAME);
    expect(sheet).toBeDefined();

    // 1. Clear, readable column names with important identity fields first
    const expectedHeaders = [
      'Name',
      'Email',
      'Date of Birth',
      'ZIP Code',
      'Guardian Email',
      'Review Status',
      'Confidence Score',
      'Matched Signals',
      'Merged From ID',
      'Matched With ID',
      'Record ID',
    ];
    const headerValues = sheet.getRow(1).values.slice(1);
    expect(headerValues).toEqual(expectedHeaders);

    // 2. No unnecessary internal fields
    const lowered = headerValues.map((h) => String(h).toLowerCase());
    for (const forbidden of ['created', 'updated', 'last seen', 'last_seen', 'device']) {
      expect(lowered.some((h) => h.includes(forbidden))).toBe(false);
    }

    // 3. Preserves exact record values, leading-zero ZIP, and numeric score
    const row1 = sheet.getRow(2);
    expect(row1.getCell(1).value).toBe('robert adler');
    expect(row1.getCell(2).value).toBe('robert.adler.1@example.com');
    expect(row1.getCell(3).value).toBe('1972-01-15');
    expect(row1.getCell(4).value).toBe('02108');
    expect(row1.getCell(4).numFmt).toBe('@');
    expect(row1.getCell(6).value).toBe('pending');
    expect(row1.getCell(7).value).toBe(0.3);
    expect(row1.getCell(7).numFmt).toBe('0.000');
    expect(row1.getCell(8).value).toBe('name_plus_dob');
    expect(row1.getCell(10).value).toBe('a0cf65b5-8484-4299-8425-964b67aa0ffc');
    expect(row1.getCell(11).value).toBe('dfa34496-fb1d-4afa-aa2b-27357e4bfbe2');

    const row2 = sheet.getRow(3);
    expect(row2.getCell(1).value).toBe('theo jordan');
    expect(row2.getCell(5).value).toBe('parent.jordan@example.com');
    expect(row2.getCell(9).value).toBe('80f595e1-e557-4bb2-a9f7-1189c1f94985');

    // 4. Styled header row
    const headerCell = sheet.getRow(1).getCell(1);
    expect(headerCell.font.bold).toBe(true);
    expect(headerCell.fill.fgColor.argb).toBe(HEADER_FILL_COLOR);
    expect(sheet.getRow(1).height).toBeGreaterThanOrEqual(24);

    // 5. Alternating row colors
    expect(row1.getCell(1).fill.fgColor.argb).toBe(EVEN_ROW_FILL_COLOR);
    expect(row2.getCell(1).fill.fgColor.argb).toBe(ODD_ROW_FILL_COLOR);

    // 6. Frozen header row
    expect(sheet.views).toHaveLength(1);
    expect(sheet.views[0].state).toBe('frozen');
    expect(sheet.views[0].ySplit).toBe(1);

    // 7. Auto-filter enabled
    expect(sheet.autoFilter).toBeDefined();

    // 8. Proper column widths
    const columns = getExportColumns({ includeReviewColumns: true });
    columns.forEach((col, index) => {
      const width = sheet.getColumn(index + 1).width;
      expect(width).toBeGreaterThanOrEqual(col.minWidth);
      expect(width).toBeLessThanOrEqual(col.maxWidth);
    });
  });

  test('hides Guardian Email column when it is empty for every row', async () => {
    const records = [
      {
        fan_id: 'dfa34496-fb1d-4afa-aa2b-27357e4bfbe2',
        name: 'robert adler',
        email: 'robert.adler.1@example.com',
        dob: '1972-01-15',
        zip: '73101',
        guardian_email: '',
        review_status: 'pending',
        confidence_score: '0.300',
        signals_matched: 'name_plus_dob',
        merged_from: '',
        matched_with_fan_id: 'a0cf65b5-8484-4299-8425-964b67aa0ffc',
      },
      {
        fan_id: '7c1b52b6-a9af-438c-a818-0a640fcf9b68',
        name: 'william bennett',
        email: 'william.bennett.1@example.com',
        dob: '1972-03-02',
        zip: '10001',
        guardian_email: null,
        review_status: '',
        confidence_score: '',
        signals_matched: '',
        merged_from: '',
        matched_with_fan_id: '',
      },
    ];

    const buffer = await buildFanExportXlsxBuffer(records, { includeReviewColumns: true });
    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(buffer);

    const sheet = loaded.getWorksheet(WORKSHEET_NAME);
    const headerValues = sheet.getRow(1).values.slice(1);
    expect(headerValues).toEqual([
      'Name',
      'Email',
      'Date of Birth',
      'ZIP Code',
      'Review Status',
      'Confidence Score',
      'Matched Signals',
      'Merged From ID',
      'Matched With ID',
      'Record ID',
    ]);
    expect(headerValues).not.toContain('Guardian Email');
    expect(sheet.getRow(2).getCell(10).value).toBe('dfa34496-fb1d-4afa-aa2b-27357e4bfbe2');

    // Empty cells must be truly blank (null), never an empty sharedString that renders as an index like '16'
    expect(sheet.getRow(2).getCell(8).value).toBeNull(); // Merged From ID on row 2
    expect(sheet.getRow(3).getCell(5).value).toBeNull(); // Review Status on row 3
    expect(sheet.getRow(3).getCell(6).value).toBeNull(); // Confidence Score on row 3
    expect(sheet.getRow(3).getCell(7).value).toBeNull(); // Matched Signals on row 3
    expect(sheet.getRow(3).getCell(8).value).toBeNull(); // Merged From ID on row 3
    expect(sheet.getRow(3).getCell(9).value).toBeNull(); // Matched With ID on row 3
    expect(sheet.getRow(3).getCell(5).type).toBe(ExcelJS.ValueType.Null);
    expect(sheet.getRow(3).getCell(8).type).toBe(ExcelJS.ValueType.Null);

    // Inspect raw OOXML: zero empty <si><t></t></si> entries in sharedStrings.xml
    // (which previously sat at index 16 and caused empty cells to render as '16')
    // and empty cells must be self-closing <c r="..." s="..."/> with no t="s" or <v>.
    const zip = await JSZip.loadAsync(buffer);
    const sstXml = await zip.file('xl/sharedStrings.xml').async('string');
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml').async('string');
    expect(sstXml).not.toMatch(/<si><t\s*\/>|<si><t><\/t><\/si>/);
    expect(sheetXml).toMatch(/<c r="H2" s="\d+"\/>/);
    expect(sheetXml).toMatch(/<c r="E3" s="\d+"\/>/);
    expect(sheetXml).toMatch(/<c r="F3" s="\d+"\/>/);
    expect(sheetXml).toMatch(/<c r="G3" s="\d+"\/>/);
    expect(sheetXml).toMatch(/<c r="H3" s="\d+"\/>/);
    expect(sheetXml).toMatch(/<c r="I3" s="\d+"\/>/);
  });

  test('handles empty record list with header-only sheet, frozen header, and filter', async () => {
    const buffer = await buildFanExportXlsxBuffer([], { includeReviewColumns: true });
    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(buffer);

    const sheet = loaded.getWorksheet(WORKSHEET_NAME);
    expect(sheet.rowCount).toBe(1);
    expect(sheet.getRow(1).values.slice(1)).not.toContain('Guardian Email');
    expect(sheet.views[0].state).toBe('frozen');
    expect(sheet.views[0].ySplit).toBe(1);
    expect(sheet.autoFilter).toBeDefined();
  });
});
