const reportService = require('../services/reportService');
const dashboardService = require('../services/dashboardService');
const catalogService = require('../services/catalogService');
const { success } = require('../utils/response');

async function dashboard(req, res, next) {
  try {
    const result = await dashboardService.getDashboard(req.user);
    return success(res, result, 'Dashboard loaded.');
  } catch (error) {
    return next(error);
  }
}

async function overview(req, res, next) {
  try {
    const result = await reportService.getOverview(req.user, req.query);
    return success(res, result, 'Service report overview loaded.');
  } catch (error) {
    return next(error);
  }
}

async function categories(req, res, next) {
  try {
    const result = await reportService.getCategoryReport(req.user, req.query);
    return success(res, result, 'Category performance report loaded.');
  } catch (error) {
    return next(error);
  }
}

async function teams(req, res, next) {
  try {
    const result = await reportService.getTeamReport(req.user, req.query);
    return success(res, result, 'Team performance report loaded.');
  } catch (error) {
    return next(error);
  }
}

async function trends(req, res, next) {
  try {
    const result = await reportService.getTrendReport(req.user, req.query);
    return success(res, result, 'Request trend report loaded.');
  } catch (error) {
    return next(error);
  }
}

async function exportReport(req, res, next) {
  try {
    const format = req.query.format || 'csv';
    const file = await reportService.exportReport(req.user, req.query, format);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Content-Length', file.buffer.length);
    return res.send(file.buffer);
  } catch (error) {
    return next(error);
  }
}

async function listCategories(req, res, next) {
  try {
    const categories = await catalogService.listCategories();
    return success(res, categories, 'Service categories loaded.');
  } catch (error) {
    return next(error);
  }
}

async function listLocations(req, res, next) {
  try {
    const locations = await catalogService.listLocations(req.query);
    return success(res, locations, 'Campus locations loaded.');
  } catch (error) {
    return next(error);
  }
}

async function listTeams(req, res, next) {
  try {
    const teams = await catalogService.listTeams(req.query);
    return success(res, teams, 'Service teams loaded.');
  } catch (error) {
    return next(error);
  }
}

async function listTechnicians(req, res, next) {
  try {
    const result = await catalogService.listAssignableTechnicians(req.user, req.query);
    return success(res, result.items, 'Service technicians loaded.', 200, { total: result.total });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  dashboard,
  overview,
  categories,
  teams,
  trends,
  exportReport,
  listCategories,
  listLocations,
  listTeams,
  listTechnicians,
};
