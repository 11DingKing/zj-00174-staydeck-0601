const assert = require("assert");
const path = require("path");
const os = require("os");
const fs = require("fs");
const Database = require("better-sqlite3");

const TEST_DB_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "staydeck-test-"));
let dbCounter = 0;

function createTestDb() {
  dbCounter += 1;
  const dbPath = path.join(TEST_DB_DIR, `test-${dbCounter}.db`);
  const db = new Database(dbPath);
  db.$path = dbPath;
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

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
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      credit_score INTEGER NOT NULL DEFAULT 100,
      credit_level TEXT NOT NULL DEFAULT 'A' CHECK(credit_level IN ('A', 'B', 'C', 'D')),
      operation_status TEXT NOT NULL DEFAULT 'normal' CHECK(operation_status IN ('normal', 'talked', 'rectifying', 'suspended'))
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
  `);

  return db;
}

function cleanupTestDb(db) {
  const dbPath = db && db.$path;
  if (db) {
    try { db.close(); } catch (e) {}
  }
  if (dbPath) {
    try {
      if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
      if (fs.existsSync(dbPath + "-shm")) fs.unlinkSync(dbPath + "-shm");
      if (fs.existsSync(dbPath + "-wal")) fs.unlinkSync(dbPath + "-wal");
    } catch (e) {}
  }
}

function cleanupAll() {
  try {
    if (fs.existsSync(TEST_DB_DIR)) fs.rmSync(TEST_DB_DIR, { recursive: true });
  } catch (e) {}
}

const STAGE_ORDER = {
  material_acceptance: 1,
  on_site_check: 2,
  license_verification: 3,
};
const STAGE_KEYS = Object.keys(STAGE_ORDER);
const NEXT_STAGE = {
  material_acceptance: "on_site_check",
  on_site_check: "license_verification",
  license_verification: null,
};
const STAGE_NAMES = {
  material_acceptance: "材料受理",
  on_site_check: "现场核查",
  license_verification: "证照核验",
};
function getStageName(stage) {
  return STAGE_NAMES[stage] || "";
}

function createHomestay(db, opts = {}) {
  const {
    name = "测试民宿",
    village = "测试村",
    capacity = 5,
    owner = "测试房东",
    open_date = "2026-01-01",
    approved_beds = 10,
    rooms = [
      { room_no: "101", room_type: "大床房", bed_count: 2 },
      { room_no: "102", room_type: "大床房", bed_count: 2 },
      { room_no: "201", room_type: "家庭房", bed_count: 4 },
      { room_no: "202", room_type: "标间", bed_count: 2 },
    ],
    status = "pending",
    current_stage = "material_acceptance",
    created_at = null,
  } = opts;

  const tx = db.transaction(() => {
    const bizResult = db
      .prepare(
        `INSERT INTO businesses (name, type, village, capacity, owner, open_date, status, current_stage${created_at ? ", created_at" : ""})
         VALUES (?, 'homestay', ?, ?, ?, ?, ?, ?${created_at ? ", ?" : ""})`,
      )
      .run(
        name,
        village,
        capacity,
        owner,
        open_date,
        status,
        current_stage,
        ...(created_at ? [created_at] : []),
      );
    const id = bizResult.lastInsertRowid;

    db.prepare(
      "INSERT INTO homestay_details (business_id, approved_beds) VALUES (?, ?)",
    ).run(id, approved_beds);

    const insertRoom = db.prepare(
      "INSERT INTO rooms (business_id, room_no, room_type, bed_count) VALUES (?, ?, ?, ?)",
    );
    for (const r of rooms) {
      insertRoom.run(id, r.room_no, r.room_type, r.bed_count);
    }

    return id;
  });

  return tx();
}

function createRestaurant(db, opts = {}) {
  const {
    name = "测试餐馆",
    village = "测试村",
    capacity = 30,
    owner = "测试老板",
    open_date = "2026-01-01",
    kitchen_area = 25.0,
    hygiene_rating = "B",
    status = "pending",
    current_stage = "material_acceptance",
  } = opts;

  const tx = db.transaction(() => {
    const bizResult = db
      .prepare(
        `INSERT INTO businesses (name, type, village, capacity, owner, open_date, status, current_stage)
         VALUES (?, 'restaurant', ?, ?, ?, ?, ?, ?)`,
      )
      .run(name, village, capacity, owner, open_date, status, current_stage);
    const id = bizResult.lastInsertRowid;

    db.prepare(
      "INSERT INTO restaurant_details (business_id, kitchen_area, hygiene_rating) VALUES (?, ?, ?)",
    ).run(id, kitchen_area, hygiene_rating);

    return id;
  });

  return tx();
}

function getBusiness(db, id) {
  return db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
}

function getReviewRecords(db, businessId) {
  return db
    .prepare(
      "SELECT * FROM review_records WHERE business_id = ? ORDER BY reviewed_at",
    )
    .all(businessId);
}

function insertReviewRecord(db, businessId, stage, result, reason, reviewer) {
  db.prepare(
    `INSERT INTO review_records (business_id, stage, result, reason, reviewer)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(businessId, stage, result, reason, reviewer);
}

function validateBusinessForReview(db, business, stage) {
  if (!business) return ["经营户不存在"];
  if (business.status !== "pending")
    return [`当前状态为"${business.status}"，不能进行审核`];
  if (business.current_stage !== stage) {
    const currentName = business.current_stage
      ? getStageName(business.current_stage)
      : "无";
    return [`当前审核阶段为${currentName}，不能进行${getStageName(stage)}`];
  }
  return [];
}

function validatePrerequisiteStages(db, businessId, stage) {
  const currentStageOrder = STAGE_ORDER[stage];
  const passedRecords = db
    .prepare(
      "SELECT stage, result FROM review_records WHERE business_id = ? AND result = 'pass' ORDER BY reviewed_at",
    )
    .all(businessId);

  for (let i = 1; i < currentStageOrder; i++) {
    const expectedStage = STAGE_KEYS.find((k) => STAGE_ORDER[k] === i);
    const hasPassed = passedRecords.some((r) => r.stage === expectedStage);
    if (!hasPassed) {
      return `前置环节${getStageName(expectedStage)}未通过，不能进行${getStageName(stage)}`;
    }
  }
  return null;
}

function advanceToNextStage(db, businessId, stage) {
  const nextStage = NEXT_STAGE[stage];
  if (nextStage) {
    db.prepare("UPDATE businesses SET current_stage = ? WHERE id = ?").run(
      nextStage,
      businessId,
    );
    return {
      message: `${getStageName(stage)}通过，进入${getStageName(nextStage)}`,
    };
  } else {
    let allPassed = true;
    for (const s of STAGE_KEYS) {
      const passed = db
        .prepare(
          "SELECT COUNT(*) as cnt FROM review_records WHERE business_id = ? AND stage = ? AND result = 'pass'",
        )
        .get(businessId, s).cnt;
      if (passed === 0) {
        allPassed = false;
        break;
      }
    }
    if (!allPassed) {
      throw new Error("存在未通过的审核环节，不能转为正常经营");
    }
    db.prepare(
      "UPDATE businesses SET status = 'operating', current_stage = NULL WHERE id = ?",
    ).run(businessId);
    return { message: "所有审核通过，已转为正常经营" };
  }
}

function rejectApplication(db, businessId, stage) {
  db.prepare("UPDATE businesses SET status = 'rejected' WHERE id = ?").run(
    businessId,
  );
  return {
    message: `${getStageName(stage)}未通过，已退回，请补正材料后重新提交`,
  };
}

function processReview(db, businessId, { stage, result, reason, reviewer }) {
  if (!stage || !result || !reviewer) {
    return { success: false, statusCode: 400, error: "缺少必填字段" };
  }
  if (!STAGE_KEYS.includes(stage)) {
    return { success: false, statusCode: 400, error: "审核阶段不正确" };
  }
  if (!["pass", "reject"].includes(result)) {
    return { success: false, statusCode: 400, error: "审核结果不正确" };
  }
  if (result === "reject" && !reason) {
    return { success: false, statusCode: 400, error: "审核退回必须说明原因" };
  }

  const business = db
    .prepare("SELECT * FROM businesses WHERE id = ?")
    .get(businessId);
  const bizErrors = validateBusinessForReview(db, business, stage);
  if (bizErrors.length > 0) {
    return { success: false, statusCode: 400, error: bizErrors[0] };
  }

  const prereqError = validatePrerequisiteStages(db, businessId, stage);
  if (prereqError) {
    return { success: false, statusCode: 400, error: prereqError };
  }

  let message = "";
  const tx = db.transaction(() => {
    insertReviewRecord(db, businessId, stage, result, reason, reviewer);
    if (result === "pass") {
      message = advanceToNextStage(db, businessId, stage).message;
    } else {
      message = rejectApplication(db, businessId, stage).message;
    }
  });

  try {
    tx();
    const updated = getBusiness(db, businessId);
    const records = getReviewRecords(db, businessId);
    return { success: true, data: { message, business: updated, review_records: records } };
  } catch (err) {
    return { success: false, statusCode: 500, error: err.message };
  }
}

function getResubmitStage(db, businessId) {
  const lastReject = db
    .prepare(
      `SELECT stage FROM review_records
       WHERE business_id = ? AND result = 'reject'
       ORDER BY reviewed_at DESC LIMIT 1`,
    )
    .get(businessId);
  return lastReject ? lastReject.stage : "material_acceptance";
}

function processResubmit(db, businessId) {
  const business = getBusiness(db, businessId);
  if (!business) return { success: false, statusCode: 404, error: "经营户不存在" };
  if (business.status !== "rejected") {
    return { success: false, statusCode: 400, error: "只有已退回的申请才能重新提交" };
  }
  const resubmitStage = getResubmitStage(db, businessId);
  db.prepare(
    "UPDATE businesses SET status = 'pending', current_stage = ? WHERE id = ?",
  ).run(resubmitStage, businessId);
  const updated = getBusiness(db, businessId);
  return {
    success: true,
    data: {
      message: `已重新提交备案申请，回到${getStageName(resubmitStage)}环节`,
      business: updated,
    },
  };
}

const passed = [];
const failed = [];

function test(name, fn) {
  try {
    fn();
    passed.push(name);
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed.push({ name, err });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assertEqual(actual, expected, msg) {
  assert.strictEqual(
    actual,
    expected,
    `${msg || ""} 期望: ${JSON.stringify(expected)}, 实际: ${JSON.stringify(actual)}`,
  );
}

function assertTrue(value, msg) {
  assert.ok(value, msg || `期望为真，实际为 ${JSON.stringify(value)}`);
}

function assertFalse(value, msg) {
  assert.ok(!value, msg || `期望为假，实际为 ${JSON.stringify(value)}`);
}

console.log("\n=== 开办备案完整流程测试 ===");
test("提交开办申请后状态应为 pending 且进入材料受理环节", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db, { name: "流程测试民宿A" });
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending", "状态");
    assertEqual(biz.current_stage, "material_acceptance", "当前环节");
  } finally {
    cleanupTestDb(db);
  }
});

test("材料受理通过 → 进入现场核查环节", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    const r = processReview(db, id, {
      stage: "material_acceptance",
      result: "pass",
      reviewer: "审核员A",
    });
    assertTrue(r.success, "审核应成功");
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending", "状态仍为 pending");
    assertEqual(biz.current_stage, "on_site_check", "应进入现场核查");
    const records = getReviewRecords(db, id);
    assertEqual(records.length, 1, "应有1条审核记录");
    assertEqual(records[0].stage, "material_acceptance", "记录环节");
    assertEqual(records[0].result, "pass", "记录结果");
  } finally {
    cleanupTestDb(db);
  }
});

test("现场核查通过 → 进入证照核验环节", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    const r = processReview(db, id, {
      stage: "on_site_check",
      result: "pass",
      reviewer: "审核员B",
    });
    assertTrue(r.success);
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending");
    assertEqual(biz.current_stage, "license_verification");
    const records = getReviewRecords(db, id);
    assertEqual(records.length, 2);
  } finally {
    cleanupTestDb(db);
  }
});

test("证照核验通过 → 三道全过转为正常经营", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    processReview(db, id, { stage: "on_site_check", result: "pass", reviewer: "B" });
    const r = processReview(db, id, {
      stage: "license_verification",
      result: "pass",
      reviewer: "审核员C",
    });
    assertTrue(r.success, "证照核验应成功");
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "operating", "应转为正常经营");
    assertEqual(biz.current_stage, null, "current_stage 应清空");
    const records = getReviewRecords(db, id);
    assertEqual(records.length, 3, "应有3条通过记录");
  } finally {
    cleanupTestDb(db);
  }
});

test("餐馆业态完整流程也能走通", () => {
  const db = createTestDb();
  try {
    const id = createRestaurant(db, { name: "流程测试餐馆" });
    assertEqual(getBusiness(db, id).current_stage, "material_acceptance");
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    assertEqual(getBusiness(db, id).current_stage, "on_site_check");
    processReview(db, id, { stage: "on_site_check", result: "pass", reviewer: "B" });
    assertEqual(getBusiness(db, id).current_stage, "license_verification");
    processReview(db, id, { stage: "license_verification", result: "pass", reviewer: "C" });
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "operating");
    assertEqual(biz.current_stage, null);
  } finally {
    cleanupTestDb(db);
  }
});

console.log("\n=== 各环节退回与补交测试 ===");
test("材料受理被退回 → 状态 rejected 且退回原因被记录", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    const rejectReason = "营业执照复印件不清晰";
    const r = processReview(db, id, {
      stage: "material_acceptance",
      result: "reject",
      reason: rejectReason,
      reviewer: "审核员A",
    });
    assertTrue(r.success);
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "rejected", "状态应为 rejected");
    const records = getReviewRecords(db, id);
    assertEqual(records.length, 1);
    assertEqual(records[0].result, "reject");
    assertEqual(records[0].reason, rejectReason, "退回原因应被记录");
    assertEqual(records[0].stage, "material_acceptance");
  } finally {
    cleanupTestDb(db);
  }
});

test("材料受理退回后重新提交 → 回到材料受理环节", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, {
      stage: "material_acceptance",
      result: "reject",
      reason: "材料不全",
      reviewer: "A",
    });
    const rs = processResubmit(db, id);
    assertTrue(rs.success);
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending", "重新提交后状态应为 pending");
    assertEqual(
      biz.current_stage,
      "material_acceptance",
      "应回到材料受理环节",
    );
  } finally {
    cleanupTestDb(db);
  }
});

test("现场核查被退回 → 状态 rejected 且原因记录", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    const rejectReason = "消防设施缺失应急照明灯";
    processReview(db, id, {
      stage: "on_site_check",
      result: "reject",
      reason: rejectReason,
      reviewer: "B",
    });
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "rejected");
    const records = getReviewRecords(db, id);
    assertEqual(records.length, 2);
    assertEqual(records[1].stage, "on_site_check");
    assertEqual(records[1].result, "reject");
    assertEqual(records[1].reason, rejectReason);
  } finally {
    cleanupTestDb(db);
  }
});

test("现场核查退回后重新提交 → 从现场核查继续而非从头再来", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    processReview(db, id, {
      stage: "on_site_check",
      result: "reject",
      reason: "消防不合格",
      reviewer: "B",
    });
    const rs = processResubmit(db, id);
    assertTrue(rs.success);
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending");
    assertEqual(
      biz.current_stage,
      "on_site_check",
      "应回到现场核查环节，不应从头走材料受理",
    );
    const r = processReview(db, id, {
      stage: "on_site_check",
      result: "pass",
      reviewer: "B",
    });
    assertTrue(r.success, "补交后现场核查应可直接通过");
    assertEqual(getBusiness(db, id).current_stage, "license_verification");
  } finally {
    cleanupTestDb(db);
  }
});

test("证照核验被退回 → 重新提交后从证照核验继续", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    processReview(db, id, { stage: "on_site_check", result: "pass", reviewer: "B" });
    processReview(db, id, {
      stage: "license_verification",
      result: "reject",
      reason: "特种行业许可证已过期",
      reviewer: "C",
    });
    assertEqual(getBusiness(db, id).status, "rejected");

    const rs = processResubmit(db, id);
    assertTrue(rs.success);
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending");
    assertEqual(
      biz.current_stage,
      "license_verification",
      "应从证照核验继续",
    );

    processReview(db, id, {
      stage: "license_verification",
      result: "pass",
      reviewer: "C",
    });
    assertEqual(getBusiness(db, id).status, "operating");
    assertEqual(getBusiness(db, id).current_stage, null);
  } finally {
    cleanupTestDb(db);
  }
});

test("退回必须提供原因，否则拒绝", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    const r = processReview(db, id, {
      stage: "material_acceptance",
      result: "reject",
      reviewer: "A",
    });
    assertFalse(r.success, "无原因退回应失败");
    assertEqual(r.statusCode, 400);
    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending", "状态不应变化");
  } finally {
    cleanupTestDb(db);
  }
});

test("非 rejected 状态不能重新提交", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    const rs = processResubmit(db, id);
    assertFalse(rs.success);
    assertEqual(rs.statusCode, 400);
  } finally {
    cleanupTestDb(db);
  }
});

console.log("\n=== 审核顺序与前置条件测试 ===");
test("跳过材料受理直接做现场核查 → 当前阶段不匹配被拒绝", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    const r = processReview(db, id, {
      stage: "on_site_check",
      result: "pass",
      reviewer: "B",
    });
    assertFalse(r.success, "直接审核非当前阶段应失败");
    assertTrue(
      r.error.includes("当前审核阶段"),
      `错误信息应提及当前审核阶段不匹配，实际错误: ${r.error}`,
    );
  } finally {
    cleanupTestDb(db);
  }
});

test("validatePrerequisiteStages 检测前置环节缺失", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    const err = validatePrerequisiteStages(db, id, "on_site_check");
    assertTrue(
      err && err.includes("前置环节"),
      `材料受理未通过时，现场核查的前置校验应报错，实际: ${JSON.stringify(err)}`,
    );

    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    const err2 = validatePrerequisiteStages(db, id, "license_verification");
    assertTrue(
      err2 && err2.includes("前置环节"),
      `现场核查未通过时，证照核验的前置校验应报错，实际: ${JSON.stringify(err2)}`,
    );

    processReview(db, id, { stage: "on_site_check", result: "pass", reviewer: "B" });
    const err3 = validatePrerequisiteStages(db, id, "license_verification");
    assertEqual(err3, null, "三道环节前置都通过后应无错误");
  } finally {
    cleanupTestDb(db);
  }
});

test("材料受理但未过现场核查，直接做证照核验 → 当前阶段不匹配被拒绝", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    const r = processReview(db, id, {
      stage: "license_verification",
      result: "pass",
      reviewer: "C",
    });
    assertFalse(r.success);
    assertTrue(
      r.error.includes("当前审核阶段"),
      `错误应提及当前审核阶段不匹配，实际: ${r.error}`,
    );
  } finally {
    cleanupTestDb(db);
  }
});

test("当前阶段不匹配时审核 → 拒绝", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    const r = processReview(db, id, {
      stage: "material_acceptance",
      result: "pass",
      reviewer: "A",
    });
    assertFalse(r.success, "已进入下一阶段后不应再审核材料受理");
    assertTrue(r.error.includes("当前审核阶段"));
  } finally {
    cleanupTestDb(db);
  }
});

console.log("\n=== 边界条件测试 ===");
test("三道环节没全过不允许变正常经营", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db, {
      status: "pending",
      current_stage: "license_verification",
    });
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");

    db.prepare(
      "UPDATE businesses SET status = 'pending', current_stage = 'license_verification' WHERE id = ?",
    ).run(id);

    const r = processReview(db, id, {
      stage: "license_verification",
      result: "pass",
      reviewer: "C",
    });
    assertFalse(r.success, "跳过现场核查不应能通过证照核验转正");
    assertEqual(r.statusCode, 400);
    assertTrue(r.error.includes("前置环节"));

    const biz = getBusiness(db, id);
    assertEqual(biz.status, "pending", "状态不应变为 operating");
  } finally {
    cleanupTestDb(db);
  }
});

test("旺季入住率按核定床位(approved_beds)而非房间数(capacity)判断", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db, {
      name: "旺季测试民宿",
      capacity: 5,
      approved_beds: 20,
      status: "operating",
      current_stage: null,
    });
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");
    insertReviewRecord(db, id, "on_site_check", "pass", null, "B");
    insertReviewRecord(db, id, "license_verification", "pass", null, "C");

    const today = new Date().toISOString().split("T")[0];
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split("T")[0]);
    }
    const insertOcc = db.prepare(
      "INSERT INTO occupancy_records (business_id, check_date, occupied_beds) VALUES (?, ?, ?)",
    );
    for (const d of dates) {
      insertOcc.run(id, d, 17);
    }

    const detail = db
      .prepare("SELECT approved_beds FROM homestay_details WHERE business_id = ?")
      .get(id);
    assertEqual(detail.approved_beds, 20, "核定床位数应为 20");
    const biz = getBusiness(db, id);
    assertEqual(biz.capacity, 5, "房间数为 5");

    const rows = db
      .prepare(
        `SELECT b.id, hd.approved_beds, b.capacity,
                MAX(o.occupied_beds) as max_occupied
         FROM businesses b
         JOIN homestay_details hd ON hd.business_id = b.id
         LEFT JOIN occupancy_records o ON o.business_id = b.id
         WHERE b.id = ? AND o.check_date >= DATE(?, '-6 days')
         GROUP BY b.id
         HAVING (MAX(o.occupied_beds) * 100.0 / hd.approved_beds) >= 85`,
      )
      .all(id, today);

    assertEqual(rows.length, 1, "按核定床位 20 计算，17/20=85% 应被命中");
    assertEqual(rows[0].approved_beds, 20);
    const ratio = (rows[0].max_occupied * 100.0) / rows[0].approved_beds;
    assertTrue(ratio >= 85, `入住率 ${ratio}% 应 >= 85%`);

    const wrongRatio = (rows[0].max_occupied * 100.0) / rows[0].capacity;
    assertTrue(
      wrongRatio > 100,
      "若按房间数 5 计算会远超 100%，证明不应按 capacity 算",
    );
  } finally {
    cleanupTestDb(db);
  }
});

test("核定床位未满阈值不会被误判为接近上限", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db, {
      name: "淡季测试民宿",
      capacity: 5,
      approved_beds: 20,
      status: "operating",
      current_stage: null,
    });
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");
    insertReviewRecord(db, id, "on_site_check", "pass", null, "B");
    insertReviewRecord(db, id, "license_verification", "pass", null, "C");

    const today = new Date().toISOString().split("T")[0];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      db.prepare(
        "INSERT INTO occupancy_records (business_id, check_date, occupied_beds) VALUES (?, ?, ?)",
      ).run(id, d.toISOString().split("T")[0], 10);
    }

    const rows = db
      .prepare(
        `SELECT b.id FROM businesses b
         JOIN homestay_details hd ON hd.business_id = b.id
         LEFT JOIN occupancy_records o ON o.business_id = b.id
         WHERE b.id = ? AND o.check_date >= DATE(?, '-6 days')
         GROUP BY b.id
         HAVING (MAX(o.occupied_beds) * 100.0 / hd.approved_beds) >= 85`,
      )
      .all(id, today);
    assertEqual(rows.length, 0, "10/20=50% 不应被判定为接近上限");
  } finally {
    cleanupTestDb(db);
  }
});

console.log("\n=== 近三年新增统计口径测试 ===");
test("有证照核验通过日期的经营户以该日期作为开办生效日", () => {
  const db = createTestDb();
  try {
    const todayStr = new Date().toISOString().split("T")[0];
    const currentYear = new Date().getFullYear();

    const id = createHomestay(db, {
      name: "证照日期优先民宿",
      open_date: "2020-01-01",
      status: "operating",
      current_stage: null,
      created_at: "2020-01-01 00:00:00",
    });

    const licenseDate = `${currentYear}-03-15 10:00:00`;
    db.prepare(
      `INSERT INTO review_records (business_id, stage, result, reviewer, reviewed_at)
       VALUES (?, 'license_verification', 'pass', '主任', ?)`,
    ).run(id, licenseDate);
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");
    insertReviewRecord(db, id, "on_site_check", "pass", null, "B");

    const row = db
      .prepare(
        `SELECT b.id,
                COALESCE(
                  (SELECT MAX(reviewed_at) FROM review_records
                   WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
                  b.created_at
                ) as effective_date
         FROM businesses b WHERE b.id = ?`,
      )
      .get(id);

    assertTrue(
      row.effective_date.startsWith(String(currentYear)),
      `生效日应取证照通过的 ${currentYear} 年，实际: ${row.effective_date}`,
    );
  } finally {
    cleanupTestDb(db);
  }
});

test("没有证照核验记录时取 created_at 作为生效日", () => {
  const db = createTestDb();
  try {
    const oldCreated = "2020-05-01 00:00:00";
    const id = createHomestay(db, {
      name: "历史遗留民宿",
      open_date: "2020-01-01",
      status: "operating",
      current_stage: null,
      created_at: oldCreated,
    });

    const row = db
      .prepare(
        `SELECT COALESCE(
                  (SELECT MAX(reviewed_at) FROM review_records
                   WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
                  b.created_at
                ) as effective_date
         FROM businesses b WHERE b.id = ?`,
      )
      .get(id);
    assertEqual(row.effective_date, oldCreated, "无证照记录应回退到 created_at");
  } finally {
    cleanupTestDb(db);
  }
});

test("近三年临界边界：恰好三年前当天算入近三年新增", () => {
  const db = createTestDb();
  try {
    const currentYear = new Date().getFullYear();
    const threeYearsAgoDate = new Date();
    threeYearsAgoDate.setFullYear(currentYear - 3);
    const threeYearsAgoStr = threeYearsAgoDate.toISOString().split("T")[0];

    const id = createHomestay(db, {
      name: "三年临界民宿",
      status: "operating",
      current_stage: null,
      created_at: `${threeYearsAgoStr} 00:00:00`,
    });

    db.prepare(
      `INSERT INTO review_records (business_id, stage, result, reviewer, reviewed_at)
       VALUES (?, 'license_verification', 'pass', '主任', ?)`,
    ).run(id, `${threeYearsAgoStr} 12:00:00`);
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");
    insertReviewRecord(db, id, "on_site_check", "pass", null, "B");

    const threeYearsAgoIso = new Date(
      new Date().setFullYear(new Date().getFullYear() - 3),
    )
      .toISOString()
      .split("T")[0];

    const cnt = db
      .prepare(
        `SELECT COUNT(DISTINCT b.id) as cnt FROM businesses b
         WHERE b.status = 'operating'
           AND COALESCE(
             (SELECT MAX(reviewed_at) FROM review_records
              WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
             b.created_at
           ) >= ?`,
      )
      .get(threeYearsAgoIso).cnt;

    assertEqual(cnt, 1, "恰好三年前当天应被计入近三年新增");
  } finally {
    cleanupTestDb(db);
  }
});

test("近三年临界边界：三年前再早一天不算近三年新增", () => {
  const db = createTestDb();
  try {
    const currentYear = new Date().getFullYear();
    const threeYearsAgoDate = new Date();
    threeYearsAgoDate.setFullYear(currentYear - 3);
    threeYearsAgoDate.setDate(threeYearsAgoDate.getDate() - 1);
    const beforeThreeYearsStr = threeYearsAgoDate.toISOString().split("T")[0];

    const id = createHomestay(db, {
      name: "超三年民宿",
      status: "operating",
      current_stage: null,
      created_at: `${beforeThreeYearsStr} 00:00:00`,
    });

    db.prepare(
      `INSERT INTO review_records (business_id, stage, result, reviewer, reviewed_at)
       VALUES (?, 'license_verification', 'pass', '主任', ?)`,
    ).run(id, `${beforeThreeYearsStr} 12:00:00`);
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");
    insertReviewRecord(db, id, "on_site_check", "pass", null, "B");

    const threeYearsAgoIso = new Date(
      new Date().setFullYear(new Date().getFullYear() - 3),
    )
      .toISOString()
      .split("T")[0];

    const cnt = db
      .prepare(
        `SELECT COUNT(DISTINCT b.id) as cnt FROM businesses b
         WHERE b.status = 'operating'
           AND COALESCE(
             (SELECT MAX(reviewed_at) FROM review_records
              WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
             b.created_at
           ) >= ?`,
      )
      .get(threeYearsAgoIso).cnt;

    assertEqual(cnt, 0, "三年零一天前的不应计入近三年新增");
  } finally {
    cleanupTestDb(db);
  }
});

test("按年份分组统计：开办日期跨年临界归入证照通过年份", () => {
  const db = createTestDb();
  try {
    const currentYear = new Date().getFullYear();
    const lastYear = currentYear - 1;

    const id = createHomestay(db, {
      name: "跨年临界民宿",
      open_date: `${lastYear}-12-30`,
      status: "operating",
      current_stage: null,
      created_at: `${lastYear}-12-30 00:00:00`,
    });

    db.prepare(
      `INSERT INTO review_records (business_id, stage, result, reviewer, reviewed_at)
       VALUES (?, 'license_verification', 'pass', '主任', ?)`,
    ).run(id, `${currentYear}-01-05 10:00:00`);
    insertReviewRecord(db, id, "material_acceptance", "pass", null, "A");
    insertReviewRecord(db, id, "on_site_check", "pass", null, "B");

    const rowCurrent = db
      .prepare(
        `SELECT COUNT(*) as cnt FROM businesses b
         WHERE b.status = 'operating'
           AND strftime('%Y', COALESCE(
             (SELECT MAX(reviewed_at) FROM review_records
              WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
             b.created_at
           )) = ?`,
      )
      .get(String(currentYear));

    const rowLast = db
      .prepare(
        `SELECT COUNT(*) as cnt FROM businesses b
         WHERE b.status = 'operating'
           AND strftime('%Y', COALESCE(
             (SELECT MAX(reviewed_at) FROM review_records
              WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
             b.created_at
           )) = ?`,
      )
      .get(String(lastYear));

    assertEqual(
      rowCurrent.cnt,
      1,
      `应归入证照通过的 ${currentYear} 年，而非 ${lastYear} 年`,
    );
    assertEqual(rowLast.cnt, 0, `${lastYear} 年计数应为 0`);
  } finally {
    cleanupTestDb(db);
  }
});

console.log("\n=== 测试数据独立性与清理验证 ===");
test("每个测试使用独立数据库，互不污染", () => {
  const db1 = createTestDb();
  try {
    const id1 = createHomestay(db1, { name: "DB1专属民宿" });
    assertTrue(id1 > 0);
    assertEqual(getBusiness(db1, id1).name, "DB1专属民宿");

    const db2Path = path.join(TEST_DB_DIR, "db2.db");
    const db2 = new Database(db2Path);
    try {
      db2.exec(`
        CREATE TABLE IF NOT EXISTS businesses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          type TEXT NOT NULL,
          village TEXT NOT NULL,
          capacity INTEGER NOT NULL,
          owner TEXT NOT NULL,
          open_date TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          current_stage TEXT,
          created_at TEXT DEFAULT (datetime('now', 'localtime')),
          credit_score INTEGER NOT NULL DEFAULT 100,
          credit_level TEXT NOT NULL DEFAULT 'A',
          operation_status TEXT NOT NULL DEFAULT 'normal'
        );
        CREATE TABLE IF NOT EXISTS homestay_details (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          business_id INTEGER NOT NULL UNIQUE,
          approved_beds INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS review_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          business_id INTEGER NOT NULL,
          stage TEXT NOT NULL,
          result TEXT NOT NULL,
          reason TEXT,
          reviewer TEXT NOT NULL,
          reviewed_at TEXT DEFAULT (datetime('now', 'localtime'))
        );
        CREATE TABLE IF NOT EXISTS occupancy_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          business_id INTEGER NOT NULL,
          check_date TEXT NOT NULL,
          occupied_beds INTEGER NOT NULL DEFAULT 0
        );
      `);
      db2
        .prepare(
          `INSERT INTO businesses (name, type, village, capacity, owner, open_date, status, current_stage)
           VALUES (?, 'homestay', 'V2', 3, 'O2', '2026-01-01', 'operating', NULL)`,
        )
        .run("DB2专属民宿");
      assertEqual(
        db2.prepare("SELECT COUNT(*) as cnt FROM businesses").get().cnt,
        1,
        "db2 应有 1 条数据",
      );
      assertEqual(
        db1.prepare("SELECT COUNT(*) as cnt FROM businesses").get().cnt,
        1,
        "db1 仍应只有 1 条数据，不受 db2 影响",
      );
    } finally {
      db2.close();
      if (fs.existsSync(db2Path)) fs.unlinkSync(db2Path);
    }
  } finally {
    cleanupTestDb(db1);
  }
});

test("已 operating 的经营户不能再审核", () => {
  const db = createTestDb();
  try {
    const id = createHomestay(db, { status: "operating", current_stage: null });
    const r = processReview(db, id, {
      stage: "material_acceptance",
      result: "pass",
      reviewer: "A",
    });
    assertFalse(r.success);
    assertTrue(r.error.includes("当前状态"));
  } finally {
    cleanupTestDb(db);
  }
});

test("完整流程走完后 is_new_this_year 判断逻辑正确", () => {
  const db = createTestDb();
  try {
    const currentYear = new Date().getFullYear();
    const id = createHomestay(db);
    processReview(db, id, { stage: "material_acceptance", result: "pass", reviewer: "A" });
    processReview(db, id, { stage: "on_site_check", result: "pass", reviewer: "B" });

    const licenseDate = `${currentYear}-06-01 10:00:00`;
    db.prepare(
      `INSERT INTO review_records (business_id, stage, result, reason, reviewer, reviewed_at)
       VALUES (?, 'license_verification', 'pass', NULL, 'C', ?)`,
    ).run(id, licenseDate);
    db.prepare(
      "UPDATE businesses SET status = 'operating', current_stage = NULL WHERE id = ?",
    ).run(id);

    const approval = db
      .prepare(
        `SELECT MAX(reviewed_at) as d FROM review_records
         WHERE business_id = ? AND stage = 'license_verification' AND result = 'pass'`,
      )
      .get(id).d;
    const biz = getBusiness(db, id);
    const effective = approval || biz.created_at;
    const isNew = new Date(effective).getFullYear() === currentYear;
    assertTrue(isNew, `今年通过证照应算今年新增，effective=${effective}`);
  } finally {
    cleanupTestDb(db);
  }
});

console.log("\n" + "=".repeat(50));
console.log(`通过: ${passed.length} / ${passed.length + failed.length}`);
cleanupAll();
if (failed.length > 0) {
  console.log(`失败: ${failed.length}`);
  for (const f of failed) {
    console.log(`  - ${f.name}: ${f.err.message}`);
  }
  process.exit(1);
} else {
  console.log("所有测试通过 ✓");
  process.exit(0);
}
