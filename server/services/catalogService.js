const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/constants');
const categoryModel = require('../models/categoryModel');
const locationModel = require('../models/locationModel');
const teamModel = require('../models/teamModel');
const userModel = require('../models/userModel');
const { escapeLike } = require('../utils/pagination');

async function listCategories() {
  const categories = await categoryModel.findAll({ activeOnly: true });
  return categories.map((category) => ({ ...category, isActive: Boolean(category.isActive) }));
}

async function listLocations(query = {}) {
  const locations = await locationModel.findAll({
    activeOnly: true,
    search: query.search ? escapeLike(query.search.trim()) : null,
  });
  return locations.map((location) => ({ ...location, isActive: Boolean(location.isActive) }));
}

async function listTeams(query = {}) {
  const teams = await teamModel.findAll({
    categoryId: query.categoryId ? Number(query.categoryId) : null,
    activeOnly: true,
  });
  return teams.map((team) => ({ ...team, isActive: Boolean(team.isActive) }));
}

async function listTechnicians(query = {}) {
  const search = query.search ? escapeLike(query.search.trim()) : null;
  const { rows, total } = await userModel.list({
    roleName: ROLES.SERVICE_TECHNICIAN,
    status: 'active',
    search,
    limit: 100,
    offset: 0,
    sortBy: 'fullName',
    order: 'ASC',
  });
  return { items: rows, total };
}

function assertAssignmentPlanner(user) {
  if (![ROLES.REQUEST_COORDINATOR, ROLES.SERVICE_SUPERVISOR, ROLES.SYSTEM_ADMINISTRATOR].includes(user.roleName)) {
    throw ApiError.forbidden('Only coordinators and supervisors can view assignable technicians.', 'ROLE_NOT_PERMITTED');
  }
}

async function listAssignableTechnicians(user, query = {}) {
  assertAssignmentPlanner(user);
  return listTechnicians(query);
}

module.exports = {
  listCategories,
  listLocations,
  listTeams,
  listTechnicians,
  listAssignableTechnicians,
};
