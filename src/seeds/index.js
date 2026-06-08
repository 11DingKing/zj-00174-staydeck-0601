const { db } = require("../db");
const { homestays } = require("./homestays");
const { restaurants } = require("./restaurants");
const { fishermen } = require("./fishermen");
const { creditScenarios } = require("./credit_scenarios");

function getCreditLevel(score) {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 60) return "C";
  return "D";
}

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function prepareStatements() {
  return {
    insertBusiness: db.prepare(`
      INSERT INTO businesses (name, type, village, capacity, owner, open_date, status, current_stage)
      VALUES (@name, @type, @village, @capacity, @owner, @open_date, @status, @current_stage)
    `),
    insertHomestayDetail: db.prepare(`
      INSERT INTO homestay_details (business_id, approved_beds)
      VALUES (?, ?)
    `),
    insertRoom: db.prepare(`
      INSERT INTO rooms (business_id, room_no, room_type, bed_count)
      VALUES (?, ?, ?, ?)
    `),
    insertRestaurantDetail: db.prepare(`
      INSERT INTO restaurant_details (business_id, kitchen_area, hygiene_rating)
      VALUES (?, ?, ?)
    `),
    insertReviewRecord: db.prepare(`
      INSERT INTO review_records (business_id, stage, result, reason, reviewer)
      VALUES (?, ?, ?, ?, ?)
    `),
    insertOccupancy: db.prepare(`
      INSERT INTO occupancy_records (business_id, check_date, occupied_beds)
      VALUES (?, ?, ?)
    `),
    insertCreditInspection: db.prepare(`
      INSERT INTO credit_inspection_records
      (business_id, inspector, inspection_date, hygiene_score, fire_safety_score,
       food_safety_score, public_security_score, environmental_score, total_score,
       deduction_points, problems, rectification_requirements)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    insertCreditDisposal: db.prepare(`
      INSERT INTO credit_disposal_records
      (business_id, disposal_level, current_credit_score, disposal_reason,
       disposer, disposal_date, deadline, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `),
    insertCreditRectification: db.prepare(`
      INSERT INTO credit_rectification_records
      (disposal_id, business_id, rectification_content, rectifier, rectification_date,
       recheck_inspector, recheck_date, recheck_result, recheck_comment, restored_points)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateBusinessCredit: db.prepare(`
      UPDATE businesses SET credit_score = ?, credit_level = ?, operation_status = ? WHERE id = ?
    `),
  };
}

function insertBusinessItem(stmts, item) {
  const result = stmts.insertBusiness.run(item.business);
  const businessId = result.lastInsertRowid;

  if (item.homestay) {
    stmts.insertHomestayDetail.run(businessId, item.homestay.approved_beds);
    if (item.rooms) {
      for (const room of item.rooms) {
        stmts.insertRoom.run(
          businessId,
          room.room_no,
          room.room_type,
          room.bed_count,
        );
      }
    }
  }

  if (item.restaurant) {
    stmts.insertRestaurantDetail.run(
      businessId,
      item.restaurant.kitchen_area,
      item.restaurant.hygiene_rating,
    );
  }

  if (item.reviews) {
    for (const review of item.reviews) {
      stmts.insertReviewRecord.run(
        businessId,
        review.stage,
        review.result,
        review.reason,
        review.reviewer,
      );
    }
  }

  if (item.occupancies) {
    for (const occ of item.occupancies) {
      stmts.insertOccupancy.run(businessId, occ.check_date, occ.occupied_beds);
    }
  }

  return {
    id: businessId,
    type: item.business.type,
    name: item.business.name,
    status: item.business.status,
  };
}

function insertCreditScenarios(stmts, operatingIds) {
  for (const scenario of creditScenarios) {
    const target = operatingIds.find((o) => o.name === scenario.targetName);
    if (!target) continue;

    for (let i = 0; i < scenario.inspections.length; i++) {
      const ins = scenario.inspections[i];
      const total = ins.scores.reduce((a, b) => a + b, 0);
      const deduction = 100 - total;
      stmts.insertCreditInspection.run(
        target.id,
        i === 0 ? "王督查" : "李审核",
        ins.date,
        ins.scores[0],
        ins.scores[1],
        ins.scores[2],
        ins.scores[3],
        ins.scores[4],
        total,
        deduction,
        ins.problems,
        ins.reqs,
      );
    }

    if (scenario.disposal) {
      const dispResult = stmts.insertCreditDisposal.run(
        target.id,
        scenario.disposal.level,
        scenario.finalScore +
          (scenario.rectification &&
          scenario.rectification.hasRecheck &&
          scenario.rectification.recheckResult === "pass"
            ? scenario.rectification.restoredPoints
            : 0),
        scenario.disposal.reason,
        "陈主任",
        scenario.disposal.date,
        scenario.disposal.deadline,
        scenario.disposal.status,
      );
      const disposalId = dispResult.lastInsertRowid;

      if (scenario.rectification) {
        stmts.insertCreditRectification.run(
          disposalId,
          target.id,
          scenario.rectification.content,
          scenario.rectification.rectifier,
          scenario.rectification.date,
          scenario.rectification.hasRecheck ? "张专员" : null,
          scenario.rectification.hasRecheck
            ? scenario.rectification.recheckDate
            : null,
          scenario.rectification.hasRecheck
            ? scenario.rectification.recheckResult
            : null,
          scenario.rectification.hasRecheck
            ? scenario.rectification.recheckComment
            : null,
          scenario.rectification.hasRecheck
            ? scenario.rectification.restoredPoints
            : 0,
        );
      }
    }

    stmts.updateBusinessCredit.run(
      scenario.finalScore,
      getCreditLevel(scenario.finalScore),
      scenario.finalStatus,
      target.id,
    );
  }
}

function getAllBusinessData() {
  return [...homestays, ...restaurants, ...fishermen];
}

function runSeed() {
  const countStmt = db.prepare("SELECT COUNT(*) as cnt FROM businesses");
  const { cnt } = countStmt.get();

  const stmts = prepareStatements();
  const allData = getAllBusinessData();

  const transaction = db.transaction(() => {
    const operatingIds = [];

    for (const item of allData) {
      const inserted = insertBusinessItem(stmts, item);
      if (inserted.status === "operating") {
        operatingIds.push(inserted);
      }
    }

    insertCreditScenarios(stmts, operatingIds);
  });

  if (cnt === 0) {
    transaction();
    console.log(
      `成功插入 ${allData.length} 条示例经营户数据及信用监管示例数据`,
    );
  } else {
    const inspCount = db
      .prepare("SELECT COUNT(*) as cnt FROM credit_inspection_records")
      .get().cnt;
    if (inspCount === 0) {
      transaction();
      console.log("已有经营户数据，已补充信用监管示例数据");
    } else {
      console.log("数据库已有数据，跳过种子数据初始化");
    }
  }
}

module.exports = {
  runSeed,
  getAllBusinessData,
  getCreditLevel,
  addDays,
};
