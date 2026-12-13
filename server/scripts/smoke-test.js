/* eslint-disable no-console */
/**
 * End-to-end API smoke test for a running INU CampServe server.
 *
 *   npm run test:api
 *
 * Defaults to http://127.0.0.1:5050 and the seeded administrator account.
 * Override with SMOKE_BASE_URL, SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD.
 * The script creates timestamped accounts and test data; it never deletes them,
 * so use it against a development database.
 */
const BASE_URL = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:5050';
const API = `${BASE_URL}/api/v1`;
const ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL || 'admin@inu.edu.et';
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD || 'Admin@12345';
const RUN = Date.now().toString(36);
const PASSWORD = 'Smoke@12345';

let passed = 0;
let failed = 0;

function expect(condition, label, detail) {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL ${label}`);
    if (detail !== undefined) {
      console.error(`       ${JSON.stringify(detail).slice(0, 800)}`);
    }
  }
  return condition;
}

function errorText(result) {
  return result && result.json
    ? `${result.status} ${result.json.code || ''} ${result.json.message || ''}`
    : `HTTP ${result ? result.status : 'no response'}`;
}

async function call(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const response = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    method,
    headers,
    body: payload,
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get('content-type') || '';
  let json = null;
  if (contentType.includes('application/json')) {
    try {
      json = JSON.parse(buffer.toString('utf8'));
    } catch {
      json = null;
    }
  }

  return { status: response.status, json, buffer, contentType, headers: response.headers };
}

async function login(identifier, password) {
  const result = await call('POST', '/auth/login', { body: { identifier, password } });
  if (result.status !== 200) {
    throw new Error(`Sign-in failed for ${identifier}: ${errorText(result)}`);
  }
  return result.json.data.token;
}

async function createStaff(adminToken, role, label) {
  const email = `${label}.${RUN}@inu.edu.et`;
  const result = await call('POST', '/admin/users', {
    token: adminToken,
    body: {
      universityId: `SMOKE-${label.toUpperCase()}-${RUN}`,
      fullName: `Smoke ${label}`,
      email,
      password: PASSWORD,
      role,
      department: 'Smoke Test Department',
    },
  });
  expect(result.status === 201, `admin creates ${role} account`, result.json);
  if (result.status !== 201) {
    throw new Error(`Cannot continue without the ${role} account.`);
  }
  return { email, id: result.json.data.id, token: await login(email, PASSWORD) };
}

async function todayOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

async function run() {
  console.log(`INU CampServe API smoke test`);
  console.log(`API: ${API}`);
  console.log(`Run: ${RUN}\n`);

  // -------------------------------------------------------------------------
  console.log('1. Health and authentication');
  // -------------------------------------------------------------------------
  const health = await call('GET', `${BASE_URL}/health`);
  expect(health.status === 200, 'health endpoint responds', health.json);

  const adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  expect(Boolean(adminToken), 'seeded administrator signs in');

  const wrongLogin = await call('POST', '/auth/login', {
    body: { identifier: ADMIN_EMAIL, password: 'definitely-wrong' },
  });
  expect(wrongLogin.status === 401, 'incorrect password is rejected', wrongLogin.json);

  const roles = await call('GET', '/admin/roles', { token: adminToken });
  expect(
    roles.status === 200 && Array.isArray(roles.json.data) && roles.json.data.length === 8,
    'eight roles are available'
  );

  const me = await call('GET', '/auth/me', { token: adminToken });
  expect(me.status === 200 && me.json.data.roleName === 'system_administrator', 'admin profile uses database role');

  // -------------------------------------------------------------------------
  console.log('\n2. Staff accounts and public registration');
  // -------------------------------------------------------------------------
  const coordinator = await createStaff(adminToken, 'request_coordinator', 'coordinator');
  const technician = await createStaff(adminToken, 'service_technician', 'technician');
  const supervisor = await createStaff(adminToken, 'service_supervisor', 'supervisor');
  const management = await createStaff(adminToken, 'university_management', 'management');

  const studentEmail = `student.${RUN}@inu.edu.et`;
  const registration = await call('POST', '/auth/register', {
    body: {
      universityId: `SMOKE-STUDENT-${RUN}`,
      fullName: 'Smoke Student',
      email: studentEmail,
      password: PASSWORD,
      role: 'student',
      department: 'Computer Science',
      phone: '+251911000000',
    },
  });
  expect(registration.status === 201, 'student self-registration succeeds', registration.json);
  expect(
    registration.json && registration.json.data.user.roleName === 'student',
    'self-registration returns the student role'
  );
  const studentToken = registration.json.data.token;
  const studentId = registration.json.data.user.id;

  const duplicateRegistration = await call('POST', '/auth/register', {
    body: {
      universityId: `SMOKE-STUDENT2-${RUN}`,
      fullName: 'Smoke Student Duplicate',
      email: studentEmail,
      password: PASSWORD,
      role: 'student',
    },
  });
  expect(duplicateRegistration.status === 409, 'duplicate email registration is rejected');

  const staffSelfRegistration = await call('POST', '/auth/register', {
    body: {
      universityId: `SMOKE-HACK-${RUN}`,
      fullName: 'Self Made Coordinator',
      email: `hack.${RUN}@inu.edu.et`,
      password: PASSWORD,
      role: 'request_coordinator',
    },
  });
  expect(staffSelfRegistration.status === 422, 'self-registration cannot choose a staff role');

  // -------------------------------------------------------------------------
  console.log('\n3. Catalogue and request submission');
  // -------------------------------------------------------------------------
  const categories = await call('GET', '/catalog/categories', { token: studentToken });
  expect(
    categories.status === 200 && categories.json.data.length === 5,
    'five active service categories are available',
    categories.json
  );
  const category = categories.json.data[0];

  const locations = await call('GET', '/catalog/locations', { token: studentToken });
  expect(locations.status === 200 && locations.json.data.length > 0, 'campus locations are available');
  const location = locations.json.data[0];

  const teams = await call('GET', `/catalog/teams?categoryId=${category.id}`, { token: studentToken });
  expect(teams.status === 200 && teams.json.data.length > 0, 'service team available for the category');
  const team = teams.json.data[0];

  const submission = await call('POST', '/requests', {
    token: studentToken,
    body: {
      categoryId: category.id,
      title: 'Smoke test electrical fault',
      description: 'Two power outlets in the smoke test laboratory are not working at all.',
      locationId: location.id,
      priority: 'medium',
    },
  });
  expect(submission.status === 201, 'student submits a service request', submission.json);
  const request = submission.json.data;
  const requestId = request.id;
  expect(/^INU-\d{4}-\d{6}$/.test(request.referenceNo), 'reference number uses INU-YYYY-NNNNNN format');
  expect(request.status === 'SUBMITTED', 'new request starts in SUBMITTED status');

  const secondSubmission = await call('POST', '/requests', {
    token: studentToken,
    body: {
      categoryId: category.id,
      title: 'Second smoke test request',
      description: 'This request exists to verify that technicians cannot read unrelated work.',
      locationId: location.id,
      priority: 'low',
    },
  });
  expect(secondSubmission.status === 201, 'student submits a second request');
  const secondRequestId = secondSubmission.json.data.id;

  const ownedList = await call('GET', '/requests', { token: studentToken });
  expect(
    ownedList.status === 200 && ownedList.json.meta.total === 2,
    'student sees exactly their own two requests',
    ownedList.json && ownedList.json.meta
  );

  const detail = await call('GET', `/requests/${requestId}`, { token: studentToken });
  expect(
    detail.status === 200 &&
      detail.json.data.referenceNo === request.referenceNo &&
      detail.json.data.history.length >= 1,
    'request detail includes status history',
    detail.json
  );

  // -------------------------------------------------------------------------
  console.log('\n4. Evidence upload and download');
  // -------------------------------------------------------------------------
  const pdfBytes = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n'
  );
  const uploadForm = new FormData();
  uploadForm.append('attachment', new Blob([pdfBytes], { type: 'application/pdf' }), 'evidence.pdf');
  const upload = await call('POST', `/requests/${requestId}/attachments`, {
    token: studentToken,
    form: uploadForm,
  });
  expect(upload.status === 201, 'student uploads a PDF evidence file', upload.json);
  const attachmentId = upload.json && upload.json.data ? upload.json.data.id : null;

  const evidenceList = await call('GET', `/requests/${requestId}/attachments`, { token: studentToken });
  expect(evidenceList.status === 200 && evidenceList.json.data.length === 1, 'evidence is listed on the request');

  const download = await call('GET', `/requests/${requestId}/attachments/${attachmentId}/download`, {
    token: studentToken,
  });
  expect(
    download.status === 200 &&
      download.contentType.includes('application/pdf') &&
      download.buffer.slice(0, 4).toString() === '%PDF',
    'authenticated evidence download returns the PDF',
    { status: download.status, contentType: download.contentType }
  );

  const unsupportedForm = new FormData();
  unsupportedForm.append('attachment', new Blob(['plain text'], { type: 'text/plain' }), 'notes.txt');
  const unsupported = await call('POST', `/requests/${requestId}/attachments`, {
    token: studentToken,
    form: unsupportedForm,
  });
  expect(unsupported.status === 400, 'unsupported evidence type is rejected');

  // -------------------------------------------------------------------------
  console.log('\n5. Role-based access control');
  // -------------------------------------------------------------------------
  const anonymous = await call('GET', '/requests');
  expect(anonymous.status === 401, 'requests require authentication');

  const studentAdminAttempt = await call('GET', '/admin/users', { token: studentToken });
  expect(studentAdminAttempt.status === 403, 'student cannot call administration endpoints');

  const studentStatusAttempt = await call('PATCH', `/requests/${requestId}/status`, {
    token: studentToken,
    body: { status: 'CLOSED' },
  });
  expect(studentStatusAttempt.status === 403, 'student cannot change request status directly');

  const technicianList = await call('GET', '/requests', { token: technician.token });
  expect(technicianList.status === 200 && technicianList.json.meta.total === 0, 'technician sees no unassigned work');

  const technicianForeignRead = await call('GET', `/requests/${secondRequestId}`, {
    token: technician.token,
  });
  expect(technicianForeignRead.status === 403, 'technician cannot read an unassigned request');

  const studentForgedRole = await call('GET', '/reports/overview', { token: studentToken });
  expect(studentForgedRole.status === 403, 'requester cannot read management reports');

  // -------------------------------------------------------------------------
  console.log('\n6. Coordinator review, priority and assignment');
  // -------------------------------------------------------------------------
  const queue = await call('GET', '/requests?status=SUBMITTED', { token: coordinator.token });
  expect(
    queue.status === 200 && queue.json.data.some((item) => item.id === requestId),
    'coordinator sees the submitted request in the queue',
    queue.json
  );

  const review = await call('PATCH', `/requests/${requestId}/status`, {
    token: coordinator.token,
    body: { status: 'UNDER_REVIEW', note: 'Request reviewed by the service coordinator.' },
  });
  expect(review.status === 200 && review.json.data.status === 'UNDER_REVIEW', 'coordinator moves request under review');

  const priority = await call('PATCH', `/requests/${requestId}/priority`, {
    token: coordinator.token,
    body: { priority: 'high', reason: 'Electrical hazard in a teaching laboratory.' },
  });
  expect(priority.status === 200 && priority.json.data.priority === 'high', 'coordinator sets priority with a reason');

  const assignment = await call('POST', `/requests/${requestId}/assignments`, {
    token: coordinator.token,
    body: { teamId: team.id, technicianId: technician.id, reason: 'Assign to the category team.' },
  });
  expect(
    assignment.status === 200 &&
      assignment.json.data.status === 'ASSIGNED' &&
      assignment.json.data.assignedTechnicianId === technician.id,
    'coordinator assigns team and technician',
    assignment.json
  );

  const assignmentHistory = await call('GET', `/requests/${requestId}/assignments`, {
    token: coordinator.token,
  });
  expect(
    assignmentHistory.status === 200 && assignmentHistory.json.data.length === 1,
    'assignment history records the assignment'
  );

  const technicianQueue = await call('GET', '/requests', { token: technician.token });
  expect(
    technicianQueue.status === 200 && technicianQueue.json.data.some((item) => item.id === requestId),
    'technician now sees the assigned request'
  );

  // -------------------------------------------------------------------------
  console.log('\n6b. Clarification and escalation path');
  // -------------------------------------------------------------------------
  const secondReview = await call('PATCH', `/requests/${secondRequestId}/status`, {
    token: coordinator.token,
    body: { status: 'UNDER_REVIEW', note: 'Second smoke request reviewed for the clarification test.' },
  });
  expect(secondReview.status === 200 && secondReview.json.data.status === 'UNDER_REVIEW', 'second request moves under review');

  const prematureFeedback = await call('POST', `/requests/${secondRequestId}/feedback`, {
    token: studentToken,
    body: { rating: 5 },
  });
  expect(prematureFeedback.status === 409, 'feedback is blocked before resolution');

  const clarification = await call('POST', `/requests/${secondRequestId}/clarifications`, {
    token: coordinator.token,
    body: { message: 'Please confirm the exact room number where the problem occurs.' },
  });
  expect(
    clarification.status === 201 && clarification.json.data.status === 'AWAITING_INFORMATION',
    'coordinator requests clarification and status becomes Awaiting Information',
    clarification.json
  );
  const clarificationMessage = clarification.json.data.messages.find(
    (message) => message.messageType === 'CLARIFICATION_REQUEST'
  );
  expect(Boolean(clarificationMessage), 'clarification message is stored on the request');

  const clarificationResponse = await call(
    'POST',
    `/requests/${secondRequestId}/clarifications/${clarificationMessage.id}/responses`,
    {
      token: studentToken,
      body: { message: 'The problem is in room 204 of the teaching block.' },
    }
  );
  expect(
    clarificationResponse.status === 201 && clarificationResponse.json.data.status === 'UNDER_REVIEW',
    'requester response returns the request to Under Review',
    clarificationResponse.json
  );

  const secondAssignment = await call('POST', `/requests/${secondRequestId}/assignments`, {
    token: coordinator.token,
    body: { teamId: team.id, technicianId: technician.id },
  });
  expect(
    secondAssignment.status === 200 && secondAssignment.json.data.status === 'ASSIGNED',
    'coordinator assigns the clarified request'
  );

  const escalated = await call('POST', `/requests/${secondRequestId}/work-updates`, {
    token: technician.token,
    body: { progressStatus: 'ESCALATED', workLog: 'Additional specialist support is required for this fault.' },
  });
  expect(escalated.status === 200 && escalated.json.data.status === 'ESCALATED', 'technician escalates the request');

  const resumed = await call('POST', `/requests/${secondRequestId}/work-updates`, {
    token: technician.token,
    body: { progressStatus: 'IN_PROGRESS', workLog: 'Specialist support was provided and work resumed.' },
  });
  expect(resumed.status === 200 && resumed.json.data.status === 'IN_PROGRESS', 'technician resumes after escalation');

  const secondResolved = await call('POST', `/requests/${secondRequestId}/work-updates`, {
    token: technician.token,
    body: {
      progressStatus: 'RESOLVED',
      workLog: 'The reported fault was repaired after specialist support.',
      resolutionDetails: 'The fault was repaired, tested and confirmed working in room 204.',
    },
  });
  expect(secondResolved.status === 200 && secondResolved.json.data.status === 'RESOLVED', 'second request is resolved');

  const secondClosed = await call('PATCH', `/requests/${secondRequestId}/status`, {
    token: supervisor.token,
    body: { status: 'CLOSED', note: 'Supervisor verified the second request and closed it.' },
  });
  expect(secondClosed.status === 200 && secondClosed.json.data.status === 'CLOSED', 'second request is closed');

  // -------------------------------------------------------------------------
  console.log('\n7. Technician work, resolution and supervisor closure');
  // -------------------------------------------------------------------------
  const started = await call('POST', `/requests/${requestId}/work-updates`, {
    token: technician.token,
    body: { progressStatus: 'IN_PROGRESS', workLog: 'Attended the laboratory and isolated the faulty circuit.' },
  });
  expect(started.status === 200 && started.json.data.status === 'IN_PROGRESS', 'technician starts work');

  const resolved = await call('POST', `/requests/${requestId}/work-updates`, {
    token: technician.token,
    body: {
      progressStatus: 'RESOLVED',
      workLog: 'Replaced the damaged outlets and verified the circuit.',
      resolutionDetails: 'Both outlets were replaced, tested and are now supplying power safely.',
    },
  });
  expect(resolved.status === 200 && resolved.json.data.status === 'RESOLVED', 'technician resolves the request');

  const closed = await call('PATCH', `/requests/${requestId}/status`, {
    token: supervisor.token,
    body: { status: 'CLOSED', note: 'Supervisor verified the resolution and closed the request.' },
  });
  expect(closed.status === 200 && closed.json.data.status === 'CLOSED', 'supervisor closes the resolved request');

  // -------------------------------------------------------------------------
  console.log('\n8. Feedback and notifications');
  // -------------------------------------------------------------------------
  const feedback = await call('POST', `/requests/${requestId}/feedback`, {
    token: studentToken,
    body: { rating: 5, comment: 'The fault was fixed quickly and the technician was professional.' },
  });
  expect(feedback.status === 201 && feedback.json.data.rating === 5, 'requester submits feedback');

  const duplicateFeedback = await call('POST', `/requests/${requestId}/feedback`, {
    token: studentToken,
    body: { rating: 4 },
  });
  expect(duplicateFeedback.status === 409, 'feedback can be submitted only once');

  const finalDetail = await call('GET', `/requests/${requestId}`, { token: studentToken });
  expect(
    finalDetail.status === 200 &&
      finalDetail.json.data.feedback &&
      finalDetail.json.data.feedback.rating === 5 &&
      finalDetail.json.data.canSubmitFeedback === false &&
      finalDetail.json.data.workUpdates.length === 2,
    'request detail exposes feedback and two work updates',
    finalDetail.json && finalDetail.json.data
  );
  expect(
    finalDetail.json.data.history.some((entry) => entry.toStatus === 'CLOSED'),
    'status history records the full lifecycle'
  );

  const notifications = await call('GET', '/notifications', { token: studentToken });
  expect(
    notifications.status === 200 && notifications.json.meta.total > 0,
    'requester received in-app notifications',
    notifications.json && notifications.json.meta
  );

  const unread = await call('GET', '/notifications/unread-count', { token: studentToken });
  expect(unread.status === 200 && unread.json.data.unread > 0, 'unread notification count is available');

  const unreadList = await call('GET', '/notifications?unreadOnly=true', { token: studentToken });
  const firstUnread = unreadList.json.data[0];
  const markRead = await call('PATCH', `/notifications/${firstUnread.id}/read`, { token: studentToken });
  expect(markRead.status === 200 && markRead.json.data.isRead === true, 'notification can be marked read');

  const markAll = await call('PATCH', '/notifications/read-all', { token: studentToken });
  expect(markAll.status === 200, 'all notifications can be marked read');

  const unreadAfter = await call('GET', '/notifications/unread-count', { token: studentToken });
  expect(unreadAfter.status === 200 && unreadAfter.json.data.unread === 0, 'unread count drops to zero');

  // -------------------------------------------------------------------------
  console.log('\n8b. Reopening and rejection');
  // -------------------------------------------------------------------------
  const reopened = await call('PATCH', `/requests/${requestId}/status`, {
    token: supervisor.token,
    body: { status: 'REOPENED', note: 'The requester reported the fault returned after closure.' },
  });
  expect(reopened.status === 200 && reopened.json.data.status === 'REOPENED', 'supervisor reopens a closed request');

  const reopenReview = await call('PATCH', `/requests/${requestId}/status`, {
    token: coordinator.token,
    body: { status: 'UNDER_REVIEW', note: 'Reopened request returned to the review queue.' },
  });
  expect(
    reopenReview.status === 200 && reopenReview.json.data.status === 'UNDER_REVIEW',
    'coordinator reviews the reopened request'
  );

  const rejected = await call('PATCH', `/requests/${requestId}/status`, {
    token: coordinator.token,
    body: { status: 'REJECTED', note: 'The fault description no longer matches the reported location.' },
  });
  expect(
    rejected.status === 200 && rejected.json.data.status === 'REJECTED',
    'coordinator rejects a reopened request with a reason',
    rejected.json
  );

  const rejectedDetail = await call('GET', `/requests/${requestId}`, { token: studentToken });
  expect(
    rejectedDetail.status === 200 &&
      rejectedDetail.json.data.rejectionReason &&
      rejectedDetail.json.data.history.some((entry) => entry.toStatus === 'REOPENED'),
    'rejection reason and reopening history are recorded',
    rejectedDetail.json && rejectedDetail.json.data
  );

  const rejectWithoutReason = await call('PATCH', `/requests/${secondRequestId}/status`, {
    token: coordinator.token,
    body: { status: 'REOPENED' },
  });
  expect(rejectWithoutReason.status === 422, 'reopening requires a written reason');

  // -------------------------------------------------------------------------
  console.log('\n9. Campus notices');
  // -------------------------------------------------------------------------
  const notice = await call('POST', '/notices', {
    token: supervisor.token,
    body: {
      title: 'Smoke test maintenance notice',
      description: 'Scheduled maintenance window created by the automated smoke test.',
      postedDate: await todayOffset(0),
      expiryDate: await todayOffset(7),
      isPublished: true,
    },
  });
  expect(notice.status === 201 && notice.json.data.status === 'Active', 'supervisor publishes an active notice', notice.json);

  const studentNotices = await call('GET', '/notices', { token: studentToken });
  expect(
    studentNotices.status === 200 && studentNotices.json.data.some((item) => item.id === notice.json.data.id),
    'student sees the active campus notice'
  );

  const studentNoticeAttempt = await call('POST', '/notices', {
    token: studentToken,
    body: {
      title: 'Unauthorised notice',
      description: 'This should not be created at all because the student role is forbidden.',
      postedDate: await todayOffset(0),
      expiryDate: await todayOffset(1),
    },
  });
  expect(studentNoticeAttempt.status === 403, 'student cannot publish campus notices');

  // -------------------------------------------------------------------------
  console.log('\n10. Reports and dashboards');
  // -------------------------------------------------------------------------
  const overview = await call('GET', '/reports/overview', { token: coordinator.token });
  expect(
    overview.status === 200 && overview.json.data.totals.total >= 2,
    'coordinator report overview summarises requests',
    overview.json && overview.json.data && overview.json.data.totals
  );

  const csv = await call('GET', '/reports/export?format=csv', { token: coordinator.token });
  expect(
    csv.status === 200 && csv.contentType.includes('text/csv') && csv.buffer.toString().includes('INU CampServe'),
    'CSV report export is generated'
  );

  const pdf = await call('GET', '/reports/export?format=pdf', { token: coordinator.token });
  expect(
    pdf.status === 200 && pdf.contentType.includes('application/pdf') && pdf.buffer.slice(0, 4).toString() === '%PDF',
    'PDF report export is generated'
  );

  const managementOverview = await call('GET', '/reports/overview', { token: management.token });
  expect(managementOverview.status === 200, 'university management can read aggregate reports');

  const managementRequests = await call('GET', '/requests', { token: management.token });
  expect(managementRequests.status === 403, 'university management cannot browse request-level records');

  const managementDashboard = await call('GET', '/dashboard', { token: management.token });
  expect(
    managementDashboard.status === 200 && managementDashboard.json.data.summary.total >= 2,
    'university management dashboard returns aggregates'
  );

  const requesterDashboard = await call('GET', '/dashboard', { token: studentToken });
  expect(
    requesterDashboard.status === 200 && requesterDashboard.json.data.summary.total === 2,
    'requester dashboard is scoped to the requester'
  );

  // -------------------------------------------------------------------------
  console.log('\n11. Administration, audit and system health');
  // -------------------------------------------------------------------------
  const audit = await call('GET', '/admin/audit-logs?limit=10', { token: adminToken });
  expect(
    audit.status === 200 && audit.json.meta.total > 0 && audit.json.data.some((row) => row.action === 'FEEDBACK_SUBMITTED'),
    'audit trail records workflow and feedback actions',
    audit.json && audit.json.meta
  );

  const healthReport = await call('GET', '/admin/system-health', { token: adminToken });
  expect(
    healthReport.status === 200 &&
      healthReport.json.data.status === 'ok' &&
      healthReport.json.data.requests.total >= 2,
    'system health reports database and workload figures'
  );

  const deactivateSelf = await call('PATCH', `/admin/users/${me.json.data.id}/status`, {
    token: adminToken,
    body: { status: 'inactive' },
  });
  expect(deactivateSelf.status === 409, 'administrator cannot deactivate their own account');

  const inactiveStudent = await call('PATCH', `/admin/users/${studentId}/status`, {
    token: adminToken,
    body: { status: 'inactive' },
  });
  expect(inactiveStudent.status === 200 && inactiveStudent.json.data.status === 'inactive', 'admin can deactivate an account');

  const blockedStudent = await call('GET', '/auth/me', { token: studentToken });
  expect(blockedStudent.status === 401, 'deactivation invalidates existing sessions');

  const reactivateStudent = await call('PATCH', `/admin/users/${studentId}/status`, {
    token: adminToken,
    body: { status: 'active' },
  });
  expect(reactivateStudent.status === 200, 'admin can reactivate the account');

  // -------------------------------------------------------------------------
  console.log('\n12. Password recovery and sign-out');
  // -------------------------------------------------------------------------
  const forgot = await call('POST', '/auth/forgot-password', { body: { email: studentEmail } });
  expect(
    forgot.status === 200 && typeof forgot.json.data.resetToken === 'string',
    'password reset token is returned in development mode',
    forgot.json
  );

  const newPassword = 'NewSmoke@12345';
  const reset = await call('POST', '/auth/reset-password', {
    body: { token: forgot.json.data.resetToken, newPassword },
  });
  expect(reset.status === 200, 'password can be reset with the token', reset.json);

  const oldPasswordLogin = await call('POST', '/auth/login', {
    body: { identifier: studentEmail, password: PASSWORD },
  });
  expect(oldPasswordLogin.status === 401, 'old password no longer works');

  const freshToken = await login(studentEmail, newPassword);
  expect(Boolean(freshToken), 'new password signs in successfully');

  const logout = await call('POST', '/auth/logout', { token: freshToken });
  expect(logout.status === 200, 'sign-out succeeds');

  const revokedUse = await call('GET', '/auth/me', { token: freshToken });
  expect(revokedUse.status === 401, 'revoked token is rejected');

  // -------------------------------------------------------------------------
  console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

run().catch((error) => {
  console.error('\nSmoke test aborted:', error.message);
  process.exitCode = 1;
});
