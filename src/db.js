const Database = require("better-sqlite3");
const path = require("path");

const dbPath = path.join(__dirname, "..", "data.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

function columnExists(table, column) {
  const rows = db.pragma(`table_info(${table})`);
  return rows.some((r) => r.name === column);
}

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS businesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('homestay', 'restaurant', 'fisherman')),
      village TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      owner TEXT NOT NULL,
      open_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'operating', 'rejected')),
      current_stage TEXT DEFAULT NULL CHECK(current_stage IN (NULL, 'material_acceptance', 'on_site_check', 'license_verification')),
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS homestay_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL UNIQUE,
      approved_beds INTEGER NOT NULL,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      room_no TEXT NOT NULL,
      room_type TEXT NOT NULL,
      bed_count INTEGER NOT NULL,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS restaurant_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL UNIQUE,
      kitchen_area REAL NOT NULL,
      hygiene_rating TEXT NOT NULL CHECK(hygiene_rating IN ('A', 'B', 'C', 'D')),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS review_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      stage TEXT NOT NULL CHECK(stage IN ('material_acceptance', 'on_site_check', 'license_verification')),
      result TEXT NOT NULL CHECK(result IN ('pass', 'reject')),
      reason TEXT DEFAULT NULL,
      reviewer TEXT NOT NULL,
      reviewed_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS occupancy_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      check_date TEXT NOT NULL,
      occupied_beds INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS credit_inspection_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      inspector TEXT NOT NULL,
      inspection_date TEXT NOT NULL,
      hygiene_score INTEGER NOT NULL DEFAULT 0,
      fire_safety_score INTEGER NOT NULL DEFAULT 0,
      food_safety_score INTEGER NOT NULL DEFAULT 0,
      public_security_score INTEGER NOT NULL DEFAULT 0,
      environmental_score INTEGER NOT NULL DEFAULT 0,
      total_score INTEGER NOT NULL DEFAULT 0,
      deduction_points INTEGER NOT NULL DEFAULT 0,
      problems TEXT DEFAULT NULL,
      rectification_requirements TEXT DEFAULT NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS credit_disposal_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      disposal_level TEXT NOT NULL CHECK(disposal_level IN ('talk', 'rectification', 'suspension')),
      current_credit_score INTEGER NOT NULL,
      disposal_reason TEXT NOT NULL,
      disposer TEXT NOT NULL,
      disposal_date TEXT NOT NULL,
      deadline TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'rectifying', 'completed', 'failed')),
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS credit_rectification_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      disposal_id INTEGER NOT NULL,
      business_id INTEGER NOT NULL,
      rectification_content TEXT NOT NULL,
      rectifier TEXT NOT NULL,
      rectification_date TEXT NOT NULL,
      recheck_inspector TEXT DEFAULT NULL,
      recheck_date TEXT DEFAULT NULL,
      recheck_result TEXT DEFAULT NULL CHECK(recheck_result IN (NULL, 'pass', 'fail')),
      recheck_comment TEXT DEFAULT NULL,
      restored_points INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (disposal_id) REFERENCES credit_disposal_records(id) ON DELETE CASCADE,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_businesses_type ON businesses(type);
    CREATE INDEX IF NOT EXISTS idx_businesses_village ON businesses(village);
    CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses(status);
    CREATE INDEX IF NOT EXISTS idx_businesses_open_date ON businesses(open_date);
    CREATE INDEX IF NOT EXISTS idx_review_records_business ON review_records(business_id);
    CREATE INDEX IF NOT EXISTS idx_occupancy_records_date ON occupancy_records(check_date);
    CREATE INDEX IF NOT EXISTS idx_credit_inspection_business ON credit_inspection_records(business_id);
    CREATE INDEX IF NOT EXISTS idx_credit_disposal_business ON credit_disposal_records(business_id);
    CREATE INDEX IF NOT EXISTS idx_credit_disposal_status ON credit_disposal_records(status);
    CREATE INDEX IF NOT EXISTS idx_credit_rectification_disposal ON credit_rectification_records(disposal_id);
  `);

  if (!columnExists("businesses", "credit_score")) {
    db.exec(
      "ALTER TABLE businesses ADD COLUMN credit_score INTEGER NOT NULL DEFAULT 100",
    );
  }
  if (!columnExists("businesses", "credit_level")) {
    db.exec(
      "ALTER TABLE businesses ADD COLUMN credit_level TEXT NOT NULL DEFAULT 'A' CHECK(credit_level IN ('A', 'B', 'C', 'D'))",
    );
  }
  if (!columnExists("businesses", "operation_status")) {
    db.exec(
      "ALTER TABLE businesses ADD COLUMN operation_status TEXT NOT NULL DEFAULT 'normal' CHECK(operation_status IN ('normal', 'talked', 'rectifying', 'suspended'))",
    );
  }
}

module.exports = { db, initDatabase };
