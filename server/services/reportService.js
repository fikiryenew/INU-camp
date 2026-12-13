const PDFDocument = require('pdfkit');
const ApiError = require('../utils/ApiError');
const {
  ROLES,
  STATUS_LABELS,
  PRIORITY_LABELS,
} = require('../config/constants');
const { parseDateRange } = require('../utils/pagination');
const reportModel = require('../models/reportModel');

const REPORT_ROLES = [
  ROLES.REQUEST_COORDINATOR,
  ROLES.SERVICE_SUPERVISOR,
  ROLES.SYSTEM_ADMINISTRATOR,
  ROLES.UNIVERSITY_MANAGEMENT,
];

function assertReportAccess(user) {
  if (!REPORT_ROLES.includes(user.roleName)) {
    throw ApiError.forbidden(
      'Reports are available to coordinators, supervisors, system administrators and university management.',
      'REPORT_ACCESS_DENIED'
    );
  }
}

function normalizeRange(query = {}) {
  const range = parseDateRange(query);
  const groupBy = ['day', 'week', 'month'].includes(query.groupBy) ? query.groupBy : 'day';
  return { ...range, groupBy };
}

async function getOverview(user, query = {}) {
  assertReportAccess(user);
  const range = normalizeRange(query);

  const [totals, feedback, statusDistribution, priorityDistribution] = await Promise.all([
    reportModel.totals(range),
    reportModel.feedbackSummary(),
    reportModel.byStatus(range),
    reportModel.byPriority(range),
  ]);

  return { range, totals, feedback, statusDistribution, priorityDistribution };
}

async function getCategoryReport(user, query = {}) {
  assertReportAccess(user);
  const range = normalizeRange(query);
  return { range, categories: await reportModel.byCategory(range) };
}

async function getTeamReport(user, query = {}) {
  assertReportAccess(user);
  const range = normalizeRange(query);
  return { range, teams: await reportModel.byTeam(range) };
}

async function getTrendReport(user, query = {}) {
  assertReportAccess(user);
  const range = normalizeRange(query);
  return { range, points: await reportModel.trends(range, range.groupBy) };
}

async function buildReportData(user, query = {}) {
  assertReportAccess(user);
  const range = normalizeRange(query);

  const [totals, feedback, statusDistribution, priorityDistribution, categories, teams] = await Promise.all([
    reportModel.totals(range),
    reportModel.feedbackSummary(),
    reportModel.byStatus(range),
    reportModel.byPriority(range),
    reportModel.byCategory(range),
    reportModel.byTeam(range),
  ]);

  return { range, totals, feedback, statusDistribution, priorityDistribution, categories, teams };
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function csvRows(rows) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

function rangeLabel(range) {
  if (!range.from && !range.to) {
    return 'All recorded dates';
  }
  return `${range.from || 'Beginning'} to ${range.to || 'Today'}`;
}

function buildCsv(data) {
  const rows = [
    ['INU CampServe Service Report'],
    ['Generated', new Date().toISOString()],
    ['Reporting period', rangeLabel(data.range)],
    [],
    ['Summary', 'Value'],
    ['Total requests', data.totals.total],
    ['Active requests', data.totals.active],
    ['Unassigned requests', data.totals.unassigned],
    ['Resolved requests', data.totals.resolved],
    ['Closed requests', data.totals.closed],
    ['Rejected requests', data.totals.rejected],
    ['Average resolution hours', data.totals.averageResolutionHours ?? ''],
    ['Average feedback rating', data.feedback.averageRating ?? ''],
    ['Feedback responses', data.feedback.totalFeedback],
    [],
    ['Status', 'Total'],
    ...data.statusDistribution.map((row) => [STATUS_LABELS[row.status] || row.status, row.total]),
    [],
    ['Priority', 'Total'],
    ...data.priorityDistribution.map((row) => [PRIORITY_LABELS[row.priority] || row.priority, row.total]),
    [],
    ['Category', 'Total', 'Active', 'Resolved', 'Closed', 'Average resolution hours'],
    ...data.categories.map((row) => [
      row.categoryName,
      row.total,
      row.active,
      row.resolved,
      row.closed,
      row.averageResolutionHours ?? '',
    ]),
    [],
    ['Service team', 'Category', 'Total', 'Active', 'Completed', 'Escalated', 'Average resolution hours'],
    ...data.teams.map((row) => [
      row.teamName,
      row.categoryName,
      row.total,
      row.active,
      row.completed,
      row.escalated,
      row.averageResolutionHours ?? '',
    ]),
  ];

  return Buffer.from(csvRows(rows), 'utf8');
}

function buildPdf(data) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text('INU CampServe Service Report', { align: 'center' });
      doc.moveDown(0.4);
      doc.fontSize(10).fillColor('#444444').text('Injibara University - Campus Services Request Management');
      doc.text(`Generated: ${new Date().toLocaleString()}`);
      doc.text(`Reporting period: ${rangeLabel(data.range)}`);
      doc.moveDown(1);

      doc.fillColor('#000000').fontSize(13).text('Summary');
      doc.moveDown(0.4);
      doc.fontSize(11);
      const summaryLines = [
        ['Total requests', data.totals.total],
        ['Active requests', data.totals.active],
        ['Unassigned requests', data.totals.unassigned],
        ['Resolved requests', data.totals.resolved],
        ['Closed requests', data.totals.closed],
        ['Rejected requests', data.totals.rejected],
        ['Average resolution hours', data.totals.averageResolutionHours ?? 'Not available'],
        ['Average feedback rating', data.feedback.averageRating ?? 'No feedback yet'],
        ['Feedback responses', data.feedback.totalFeedback],
      ];
      summaryLines.forEach(([label, value]) => {
        doc.text(`${label}: ${value}`);
      });

      doc.moveDown(1);
      doc.fontSize(13).text('Requests by status');
      doc.moveDown(0.4);
      doc.fontSize(11);
      data.statusDistribution.forEach((row) => {
        doc.text(`${STATUS_LABELS[row.status] || row.status}: ${row.total}`);
      });

      doc.moveDown(1);
      doc.fontSize(13).text('Performance by service category');
      doc.moveDown(0.4);
      doc.fontSize(10);
      data.categories.forEach((row) => {
        doc.text(
          `${row.categoryName} - total ${row.total}, active ${row.active}, resolved ${row.resolved}, closed ${row.closed}, average resolution ${
            row.averageResolutionHours ?? 'n/a'
          } hours`
        );
        doc.moveDown(0.15);
      });

      doc.moveDown(0.8);
      doc.fontSize(13).text('Team workload');
      doc.moveDown(0.4);
      doc.fontSize(10);
      data.teams.forEach((row) => {
        doc.text(
          `${row.teamName} (${row.categoryName}) - total ${row.total}, active ${row.active}, completed ${row.completed}, escalated ${row.escalated}`
        );
        doc.moveDown(0.15);
      });

      const pageCount = doc.bufferedPageRange().count;
      for (let page = 0; page < pageCount; page += 1) {
        doc.switchToPage(page);
        doc.fontSize(8).fillColor('#666666').text(
          `INU CampServe report - page ${page + 1} of ${pageCount}`,
          48,
          doc.page.height - 40,
          { align: 'center', width: doc.page.width - 96 }
        );
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

async function exportReport(user, query = {}, format = 'csv') {
  const requested = String(format || 'csv').toLowerCase();
  if (!['csv', 'pdf'].includes(requested)) {
    throw ApiError.badRequest('Report format must be csv or pdf.');
  }

  const data = await buildReportData(user, query);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  if (requested === 'csv') {
    return {
      buffer: buildCsv(data),
      contentType: 'text/csv; charset=utf-8',
      filename: `inu-campserve-service-report-${timestamp}.csv`,
    };
  }

  return {
    buffer: await buildPdf(data),
    contentType: 'application/pdf',
    filename: `inu-campserve-service-report-${timestamp}.pdf`,
  };
}

module.exports = {
  REPORT_ROLES,
  getOverview,
  getCategoryReport,
  getTeamReport,
  getTrendReport,
  exportReport,
};
