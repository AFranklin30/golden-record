'use strict';

const ExcelJS = require('exceljs');

const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const WORKSHEET_NAME = 'Golden Records';

const HEADER_FILL_COLOR = 'FF1E3A5F';
const HEADER_FONT_COLOR = 'FFFFFFFF';
const HEADER_BORDER_COLOR = 'FF0F243E';
const BODY_FONT_COLOR = 'FF1F2937';
const EVEN_ROW_FILL_COLOR = 'FFFFFFFF';
const ODD_ROW_FILL_COLOR = 'FFF4F7FA';
const ROW_BORDER_COLOR = 'FFE5E7EB';

const IDENTITY_COLUMNS = [
  { header: 'Name',           key: 'name',           minWidth: 18, maxWidth: 36, align: 'left' },
  { header: 'Email',          key: 'email',          minWidth: 24, maxWidth: 42, align: 'left' },
  { header: 'Date of Birth',  key: 'dob',            minWidth: 15, maxWidth: 18, align: 'center' },
  { header: 'ZIP Code',       key: 'zip',            minWidth: 12, maxWidth: 16, align: 'center', numFmt: '@' },
];

const GUARDIAN_EMAIL_COLUMN = {
  header: 'Guardian Email',
  key: 'guardian_email',
  minWidth: 20,
  maxWidth: 42,
  align: 'left',
};

const REVIEW_COLUMNS = [
  { header: 'Review Status',    key: 'review_status',       minWidth: 16, maxWidth: 20, align: 'center' },
  { header: 'Confidence Score', key: 'confidence_score',    minWidth: 18, maxWidth: 20, align: 'right', numFmt: '0.000', numeric: true },
  { header: 'Matched Signals',  key: 'signals_matched',     minWidth: 20, maxWidth: 44, align: 'left' },
];

const REFERENCE_COLUMNS_WITH_REVIEW = [
  { header: 'Merged From ID',   key: 'merged_from',         minWidth: 20, maxWidth: 42, align: 'left' },
  { header: 'Matched With ID',  key: 'matched_with_fan_id', minWidth: 20, maxWidth: 42, align: 'left' },
  { header: 'Record ID',        key: 'fan_id',              minWidth: 38, maxWidth: 42, align: 'left' },
];

const REFERENCE_COLUMNS_BASE = [
  { header: 'Merged From ID',   key: 'merged_from',         minWidth: 20, maxWidth: 42, align: 'left' },
  { header: 'Record ID',        key: 'fan_id',              minWidth: 38, maxWidth: 42, align: 'left' },
];

function getExportColumns({ includeReviewColumns = true, includeGuardianEmail = true } = {}) {
  const identity = includeGuardianEmail
    ? [...IDENTITY_COLUMNS, GUARDIAN_EMAIL_COLUMN]
    : [...IDENTITY_COLUMNS];
  if (includeReviewColumns) {
    return [
      ...identity,
      ...REVIEW_COLUMNS,
      ...REFERENCE_COLUMNS_WITH_REVIEW,
    ];
  }
  return [
    ...identity,
    ...REFERENCE_COLUMNS_BASE,
  ];
}

function toCellValue(value, col) {
  if (value === null || value === undefined || value === '') return null;
  if (col.numeric) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : String(value);
  }
  return String(value);
}

function displayLength(value, col) {
  if (value === null || value === undefined || value === '') return 0;
  if (col.numeric && typeof value === 'number') {
    return value.toFixed(3).length;
  }
  return String(value).length;
}

async function buildFanExportWorkbook(records, { includeReviewColumns = true } = {}) {
  const hasGuardianEmail = records.some(
    (rec) => rec && rec.guardian_email !== null && rec.guardian_email !== undefined && String(rec.guardian_email).trim() !== ''
  );
  const columns = getExportColumns({
    includeReviewColumns,
    includeGuardianEmail: hasGuardianEmail,
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Golden Record';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet(WORKSHEET_NAME, {
    views: [{ state: 'frozen', ySplit: 1, activeCell: 'A2', showGridLines: true }],
  });

  worksheet.columns = columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.minWidth,
  }));

  const maxLengths = columns.map((col) => col.header.length);

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    const rowData = {};
    columns.forEach((col, colIndex) => {
      const cellValue = toCellValue(rec[col.key], col);
      rowData[col.key] = cellValue;
      const len = displayLength(cellValue, col);
      if (len > maxLengths[colIndex]) {
        maxLengths[colIndex] = len;
      }
    });

    const row = worksheet.addRow(rowData);
    row.height = 20;

    const fillColor = i % 2 === 0 ? EVEN_ROW_FILL_COLOR : ODD_ROW_FILL_COLOR;
    columns.forEach((col, colIndex) => {
      const cell = row.getCell(colIndex + 1);
      cell.font = {
        name: 'Calibri',
        size: 10,
        color: { argb: BODY_FONT_COLOR },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: fillColor },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.align || 'left',
      };
      cell.border = {
        bottom: { style: 'thin', color: { argb: ROW_BORDER_COLOR } },
      };
      if (col.numFmt && cell.value !== null && cell.value !== '') {
        cell.numFmt = col.numFmt;
      }
    });
  }

  // Style header row
  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  columns.forEach((col, colIndex) => {
    const cell = headerRow.getCell(colIndex + 1);
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: HEADER_FONT_COLOR },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: HEADER_FILL_COLOR },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: col.align || 'left',
    };
    cell.border = {
      bottom: { style: 'medium', color: { argb: HEADER_BORDER_COLOR } },
    };
  });

  // Set computed column widths with padding and sensible bounds
  columns.forEach((col, colIndex) => {
    const computed = maxLengths[colIndex] + 4;
    worksheet.getColumn(colIndex + 1).width = Math.min(col.maxWidth, Math.max(col.minWidth, computed));
  });

  // Enable auto-filter across the full table (or header row when empty)
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, records.length + 1), column: columns.length },
  };

  return workbook;
}

async function buildFanExportXlsxBuffer(records, options = {}) {
  const workbook = await buildFanExportWorkbook(records, options);
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = {
  XLSX_CONTENT_TYPE,
  WORKSHEET_NAME,
  HEADER_FILL_COLOR,
  EVEN_ROW_FILL_COLOR,
  ODD_ROW_FILL_COLOR,
  getExportColumns,
  buildFanExportWorkbook,
  buildFanExportXlsxBuffer,
};
