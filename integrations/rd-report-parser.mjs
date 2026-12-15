import '../prototype-v2/rd-report-parser.js';

export const {
  parseRdReport,
  stripHtmlToLines,
  buildAntigravityMcpPrompt,
  MAX_FACT_SHEET_CHARS,
  MAX_SECTION_CHARS
} = globalThis.RdReportParser;
