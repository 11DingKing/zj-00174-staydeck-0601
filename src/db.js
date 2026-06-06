const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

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

    CREATE INDEX IF NOT EXISTS idx_businesses_type ON businesses(type);
    CREATE INDEX IF NOT EXISTS idx_businesses_village ON businesses(village);
    CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses(status);
    CREATE INDEX IF NOT EXISTS idx_businesses_open_date ON businesses(open_date);
    CREATE INDEX IF NOT EXISTS idx_review_records_business ON review_records(business_id);
    CREATE INDEX IF NOT EXISTS idx_occupancy_records_date ON occupancy_records(check_date);
  `);
}

module.exports = { db, initDatabase };
