-- ===========================================================================
-- INU CampServe - Campus Services Request Management System
-- MySQL 8.0+ / MariaDB 10.6+ database schema
--
-- Run with:
--   mysql -u root -p < database/database.sql
-- or from the server folder:
--   npm run db:init
--
-- The script is idempotent: existing tables and reference rows are preserved.
-- ===========================================================================

CREATE DATABASE IF NOT EXISTS inu_campserve
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE inu_campserve;

-- ---------------------------------------------------------------------------
-- Roles and accounts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  display_name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  university_id VARCHAR(40) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NULL,
  department VARCHAR(120) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id TINYINT UNSIGNED NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  last_login_at DATETIME NULL,
  password_changed_at DATETIME NULL,
  token_version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_university_id (university_id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role_id),
  KEY idx_users_status (status),
  KEY idx_users_name (full_name),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_password_reset_token_hash (token_hash),
  KEY idx_password_reset_user (user_id),
  KEY idx_password_reset_expiry (expires_at),
  CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS revoked_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  jti CHAR(36) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reason VARCHAR(120) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_revoked_tokens_jti (jti),
  KEY idx_revoked_tokens_user (user_id),
  KEY idx_revoked_tokens_expiry (expires_at),
  CONSTRAINT fk_revoked_tokens_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Service catalogue
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS service_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  responsible_department VARCHAR(150) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_service_categories_code (code),
  UNIQUE KEY uq_service_categories_name (name),
  KEY idx_service_categories_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_teams (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  contact_email VARCHAR(150) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_service_teams_name (name),
  KEY idx_service_teams_category (category_id),
  KEY idx_service_teams_active (is_active),
  CONSTRAINT fk_service_teams_category FOREIGN KEY (category_id) REFERENCES service_categories (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campus_locations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  building VARCHAR(120) NOT NULL,
  room_area VARCHAR(120) NULL,
  description VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_campus_locations_building_room (building, room_area),
  KEY idx_campus_locations_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Requests and workflow
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS request_reference_sequences (
  ref_year SMALLINT UNSIGNED NOT NULL,
  last_value INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (ref_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference_no VARCHAR(30) NOT NULL,
  requester_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  location_id BIGINT UNSIGNED NULL,
  location_text VARCHAR(220) NOT NULL,
  priority ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
  status ENUM(
    'SUBMITTED',
    'UNDER_REVIEW',
    'AWAITING_INFORMATION',
    'ASSIGNED',
    'IN_PROGRESS',
    'ESCALATED',
    'RESOLVED',
    'CLOSED',
    'REOPENED',
    'REJECTED'
  ) NOT NULL DEFAULT 'SUBMITTED',
  assigned_team_id BIGINT UNSIGNED NULL,
  assigned_technician_id BIGINT UNSIGNED NULL,
  assigned_at DATETIME NULL,
  started_at DATETIME NULL,
  escalated_at DATETIME NULL,
  resolved_by BIGINT UNSIGNED NULL,
  resolved_at DATETIME NULL,
  closed_by BIGINT UNSIGNED NULL,
  closed_at DATETIME NULL,
  reopened_at DATETIME NULL,
  rejection_reason VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_service_requests_reference (reference_no),
  KEY idx_service_requests_requester (requester_id),
  KEY idx_service_requests_category (category_id),
  KEY idx_service_requests_status (status),
  KEY idx_service_requests_priority (priority),
  KEY idx_service_requests_team (assigned_team_id),
  KEY idx_service_requests_technician (assigned_technician_id),
  KEY idx_service_requests_created (created_at),
  KEY idx_service_requests_resolved (resolved_at),
  CONSTRAINT fk_service_requests_requester FOREIGN KEY (requester_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_service_requests_category FOREIGN KEY (category_id) REFERENCES service_categories (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_service_requests_location FOREIGN KEY (location_id) REFERENCES campus_locations (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_service_requests_team FOREIGN KEY (assigned_team_id) REFERENCES service_teams (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_service_requests_technician FOREIGN KEY (assigned_technician_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_service_requests_resolved_by FOREIGN KEY (resolved_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_service_requests_closed_by FOREIGN KEY (closed_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS request_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  from_status ENUM(
    'SUBMITTED',
    'UNDER_REVIEW',
    'AWAITING_INFORMATION',
    'ASSIGNED',
    'IN_PROGRESS',
    'ESCALATED',
    'RESOLVED',
    'CLOSED',
    'REOPENED',
    'REJECTED'
  ) NULL,
  to_status ENUM(
    'SUBMITTED',
    'UNDER_REVIEW',
    'AWAITING_INFORMATION',
    'ASSIGNED',
    'IN_PROGRESS',
    'ESCALATED',
    'RESOLVED',
    'CLOSED',
    'REOPENED',
    'REJECTED'
  ) NOT NULL,
  actor_id BIGINT UNSIGNED NULL,
  note VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_status_history_request (request_id),
  KEY idx_status_history_created (created_at),
  CONSTRAINT fk_status_history_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_status_history_actor FOREIGN KEY (actor_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS request_priority_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  old_priority ENUM('low', 'medium', 'high') NOT NULL,
  new_priority ENUM('low', 'medium', 'high') NOT NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_priority_history_request (request_id),
  CONSTRAINT fk_priority_history_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_priority_history_user FOREIGN KEY (changed_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  team_id BIGINT UNSIGNED NOT NULL,
  technician_id BIGINT UNSIGNED NULL,
  assigned_by BIGINT UNSIGNED NOT NULL,
  action ENUM('ASSIGNED', 'REASSIGNED') NOT NULL DEFAULT 'ASSIGNED',
  reason VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assignments_request (request_id),
  KEY idx_assignments_active (request_id, is_active),
  KEY idx_assignments_technician (technician_id),
  CONSTRAINT fk_assignments_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_assignments_team FOREIGN KEY (team_id) REFERENCES service_teams (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_technician FOREIGN KEY (technician_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_assignments_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS work_updates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  technician_id BIGINT UNSIGNED NOT NULL,
  progress_status ENUM('IN_PROGRESS', 'ESCALATED', 'RESOLVED') NOT NULL,
  work_log TEXT NOT NULL,
  resolution_details TEXT NULL,
  status_history_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_work_updates_request (request_id),
  KEY idx_work_updates_technician (technician_id),
  KEY idx_work_updates_created (created_at),
  CONSTRAINT fk_work_updates_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_work_updates_technician FOREIGN KEY (technician_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_work_updates_history FOREIGN KEY (status_history_id) REFERENCES request_status_history (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  uploaded_by BIGINT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_attachments_stored_name (stored_name),
  KEY idx_attachments_request (request_id),
  KEY idx_attachments_uploader (uploaded_by),
  CONSTRAINT fk_attachments_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_attachments_uploader FOREIGN KEY (uploaded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS request_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  message_type ENUM('CLARIFICATION_REQUEST', 'CLARIFICATION_RESPONSE', 'SYSTEM_NOTE') NOT NULL,
  message TEXT NOT NULL,
  related_message_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_request_messages_request (request_id),
  KEY idx_request_messages_created (created_at),
  CONSTRAINT fk_request_messages_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_request_messages_sender FOREIGN KEY (sender_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_request_messages_related FOREIGN KEY (related_message_id) REFERENCES request_messages (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  requester_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_feedback_request (request_id),
  KEY idx_feedback_requester (requester_id),
  CONSTRAINT chk_feedback_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_feedback_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_feedback_requester FOREIGN KEY (requester_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Notifications, notices and audit
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  recipient_id BIGINT UNSIGNED NOT NULL,
  request_id BIGINT UNSIGNED NULL,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(160) NOT NULL,
  message VARCHAR(1000) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_recipient (recipient_id),
  KEY idx_notifications_unread (recipient_id, is_read),
  KEY idx_notifications_created (created_at),
  CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_notifications_request FOREIGN KEY (request_id) REFERENCES service_requests (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_notices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  posted_by BIGINT UNSIGNED NOT NULL,
  posted_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_service_notices_dates (posted_date, expiry_date),
  KEY idx_service_notices_published (is_published),
  CONSTRAINT chk_service_notices_dates CHECK (expiry_date >= posted_date),
  CONSTRAINT fk_service_notices_user FOREIGN KEY (posted_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id BIGINT UNSIGNED NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_logs_actor (actor_id),
  KEY idx_audit_logs_action (action),
  KEY idx_audit_logs_entity (entity_type, entity_id),
  KEY idx_audit_logs_created (created_at),
  CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS system_settings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(80) NOT NULL,
  setting_value TEXT NULL,
  description VARCHAR(255) NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_system_settings_key (setting_key),
  CONSTRAINT fk_system_settings_user FOREIGN KEY (updated_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Append-only protection for workflow and audit records (NFR-12)
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_status_history_no_update;
CREATE TRIGGER trg_status_history_no_update
BEFORE UPDATE ON request_status_history
FOR EACH ROW SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Request status history is append-only.';

DROP TRIGGER IF EXISTS trg_status_history_no_delete;
CREATE TRIGGER trg_status_history_no_delete
BEFORE DELETE ON request_status_history
FOR EACH ROW SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Request status history is append-only.';

DROP TRIGGER IF EXISTS trg_audit_logs_no_update;
CREATE TRIGGER trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
FOR EACH ROW SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Audit logs are append-only.';

DROP TRIGGER IF EXISTS trg_audit_logs_no_delete;
CREATE TRIGGER trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
FOR EACH ROW SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Audit logs are append-only.';

-- ===========================================================================
-- Reference data
-- ===========================================================================
INSERT IGNORE INTO roles (id, name, display_name, description) VALUES
  (1, 'student', 'Student', 'Requests campus services and tracks personal requests.'),
  (2, 'instructor', 'Instructor / Academic Staff', 'Requests services for academic spaces and work areas.'),
  (3, 'administrative_staff', 'Administrative Staff', 'Requests services for offices and administrative spaces.'),
  (4, 'request_coordinator', 'Request Coordinator', 'Reviews, prioritises, clarifies and assigns requests.'),
  (5, 'service_technician', 'Service Technician', 'Performs assigned service work and records progress.'),
  (6, 'service_supervisor', 'Service Supervisor', 'Monitors teams, handles escalation and verifies closure.'),
  (7, 'system_administrator', 'System Administrator', 'Manages accounts, roles, categories and audit review.'),
  (8, 'university_management', 'University Management', 'Reads authorised service performance summaries.');

INSERT IGNORE INTO service_categories
  (code, name, description, responsible_department, is_active)
VALUES
  ('ELECTRICAL', 'Electrical Services', 'Electrical faults, lighting, power outlets and related campus electrical work.', 'Facilities Management', 1),
  ('WATER', 'Water Supply', 'Water supply faults, leaks, pressure problems and sanitary plumbing.', 'Facilities Management', 1),
  ('DORMITORY', 'Dormitory Services', 'Student residence facilities, shared water points and dormitory maintenance.', 'Student Services', 1),
  ('INTERNET', 'Internet / Network Services', 'Campus network, Wi-Fi and internet connectivity problems.', 'ICT Directorate', 1),
  ('LAB_CLASSROOM', 'Laboratory / Classroom Services', 'Teaching spaces, laboratory fittings and classroom facilities.', 'Academic Affairs', 1);

INSERT IGNORE INTO service_teams (category_id, name, description, contact_email, is_active)
SELECT id, 'Electrical Services Team', 'Handles electrical service requests.', 'electrical.services@inu.edu.et', 1
FROM service_categories WHERE code = 'ELECTRICAL';

INSERT IGNORE INTO service_teams (category_id, name, description, contact_email, is_active)
SELECT id, 'Water Services Team', 'Handles water supply and plumbing service requests.', 'water.services@inu.edu.et', 1
FROM service_categories WHERE code = 'WATER';

INSERT IGNORE INTO service_teams (category_id, name, description, contact_email, is_active)
SELECT id, 'Dormitory Services Team', 'Handles student residence service requests.', 'dormitory.services@inu.edu.et', 1
FROM service_categories WHERE code = 'DORMITORY';

INSERT IGNORE INTO service_teams (category_id, name, description, contact_email, is_active)
SELECT id, 'ICT / Network Services Team', 'Handles campus network and internet service requests.', 'ict.services@inu.edu.et', 1
FROM service_categories WHERE code = 'INTERNET';

INSERT IGNORE INTO service_teams (category_id, name, description, contact_email, is_active)
SELECT id, 'Laboratory and Classroom Services Team', 'Handles laboratory and classroom facility requests.', 'academic.services@inu.edu.et', 1
FROM service_categories WHERE code = 'LAB_CLASSROOM';

INSERT IGNORE INTO campus_locations (building, room_area, description, is_active) VALUES
  ('Administration Block', 'Ground Floor', 'Administrative offices and reception areas.', 1),
  ('Science Block', NULL, 'Science laboratories and teaching rooms.', 1),
  ('Teaching Block', NULL, 'General classrooms and teaching rooms.', 1),
  ('Library', 'Study Area', 'Library reading and study areas.', 1),
  ('Student Residence', 'Block A', 'Student dormitory block A.', 1),
  ('Student Residence', 'Block B', 'Student dormitory block B.', 1),
  ('Cafeteria', NULL, 'Campus dining hall and serving areas.', 1),
  ('ICT Center', NULL, 'Computer laboratories and network facilities.', 1),
  ('Engineering Workshop', NULL, 'Engineering practical workshop areas.', 1),
  ('Health Center', NULL, 'Campus health service building.', 1);

INSERT IGNORE INTO system_settings (setting_key, setting_value, description) VALUES
  ('institution_name', 'Injibara University', 'Name shown in institutional communications.'),
  ('support_email', 'support@inu.edu.et', 'Contact address for service desk support.'),
  ('default_page_size', '10', 'Default number of rows returned by paginated screens.');

-- ---------------------------------------------------------------------------
-- Initial system administrator
-- University ID : INU-ADMIN-001
-- Email         : admin@inu.edu.et
-- Password      : Admin@12345   (change immediately after first sign-in)
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO users
  (university_id, full_name, email, phone, department, password_hash, role_id, status)
SELECT
  'INU-ADMIN-001',
  'INU CampServe Administrator',
  'admin@inu.edu.et',
  NULL,
  'ICT Directorate',
  '$2b$12$LfBw7I1dPK/d0vdASZ602e916D1mmiSlpG3le848KGuEqPLyqOyeC',
  id,
  'active'
FROM roles WHERE name = 'system_administrator';
