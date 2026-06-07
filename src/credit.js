const express = require("express");
const { db } = require("./db");

const router = express.Router();

const TYPE_NAMES = {
  homestay: "民宿",
  restaurant: "特色餐饮",
  fisherman: "渔家乐",
};

const DISPOSAL_LEVEL_NAMES = {
  talk: "约谈提醒",
  rectification: "限期整改",
  suspension: "暂停经营",
};

const OPERATION_STATUS_NAMES = {
  normal: "正常经营",
  talked: "已约谈",
  rectifying: "整改中",
  suspended: "暂停经营",
};

const INSPECTION_ITEMS = [
  { key: "hygiene", name: "卫生状况", full_score: 20 },
  { key: "fire_safety", name: "消防安全", full_score: 20 },
  { key: "food_safety", name: "食品安全", full_score: 20 },
  { key: "public_security", name: "公共安全", full_score: 20 },
  { key: "environmental", name: "环境卫生", full_score: 20 },
];

function getCreditLevel(score) {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 60) return "C";
  return "D";
}

function getDisposalLevel(score) {
  if (score < 60) return "suspension";
  if (score < 80) return "rectification";
  if (score < 90) return "talk";
  return null;
}

function getBusinessWithCredit(id) {
  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
  if (!business) return null;
  business.type_name = TYPE_NAMES[business.type];
  business.credit_level_name = {
    A: "信用优秀",
    B: "信用良好",
    C: "信用一般",
    D: "信用较差",
  }[business.credit_level];
  business.operation_status_name = OPERATION_STATUS_NAMES[business.operation_status];
  if (business.type === "homestay") {
    business.homestay_detail = db
      .prepare("SELECT * FROM homestay_details WHERE business_id = ?")
      .get(id);
    business.rooms = db
      .prepare("SELECT * FROM rooms WHERE business_id = ?")
      .all(id);
  } else if (business.type === "restaurant") {
    business.restaurant_detail = db
      .prepare("SELECT * FROM restaurant_details WHERE business_id = ?")
      .get(id);
  }
  business.credit_inspections = db
    .prepare(
      "SELECT * FROM credit_inspection_records WHERE business_id = ? ORDER BY inspection_date DESC, id DESC",
    )
    .all(id);
  business.credit_disposals = db
    .prepare(
      "SELECT * FROM credit_disposal_records WHERE business_id = ? ORDER BY disposal_date DESC, id DESC",
    )
    .all(id);
  for (const d of business.credit_disposals) {
    d.disposal_level_name = DISPOSAL_LEVEL_NAMES[d.disposal_level];
    d.status_name = {
      pending: "待处理",
      rectifying: "整改中",
      completed: "已完成",
      failed: "未通过",
    }[d.status];
    d.rectification_records = db
      .prepare(
        "SELECT * FROM credit_rectification_records WHERE disposal_id = ? ORDER BY rectification_date DESC, id DESC",
      )
      .all(d.id);
  }
  return business;
}

router.get("/inspection-items", (req, res) => {
  res.json({
    inspection_items: INSPECTION_ITEMS,
    disposal_levels: [
      { key: "talk", name: "约谈提醒", score_range: "80-89分" },
      { key: "rectification", name: "限期整改", score_range: "60-79分" },
      { key: "suspension", name: "暂停经营", score_range: "60分以下" },
    ],
    credit_levels: [
      { key: "A", name: "信用优秀", score_range: "90-100分" },
      { key: "B", name: "信用良好", score_range: "80-89分" },
      { key: "C", name: "信用一般", score_range: "60-79分" },
      { key: "D", name: "信用较差", score_range: "0-59分" },
    ],
    operation_statuses: [
      { key: "normal", name: "正常经营" },
      { key: "talked", name: "已约谈" },
      { key: "rectifying", name: "整改中" },
      { key: "suspended", name: "暂停经营" },
    ],
  });
});

router.post("/inspections", (req, res) => {
  const {
    business_id,
    inspector,
    inspection_date,
    hygiene_score,
    fire_safety_score,
    food_safety_score,
    public_security_score,
    environmental_score,
    problems,
    rectification_requirements,
  } = req.body;

  if (!business_id || !inspector || !inspection_date) {
    return res.status(400).json({ error: "缺少必填字段：经营户ID、检查人、检查日期" });
  }

  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(business_id);
  if (!business) {
    return res.status(404).json({ error: "经营户不存在" });
  }
  if (business.status !== "operating") {
    return res.status(400).json({ error: "只有正常经营的经营户才能进行信用检查" });
  }

  const scores = {
    hygiene: Number(hygiene_score) || 0,
    fire_safety: Number(fire_safety_score) || 0,
    food_safety: Number(food_safety_score) || 0,
    public_security: Number(public_security_score) || 0,
    environmental: Number(environmental_score) || 0,
  };

  for (const item of INSPECTION_ITEMS) {
    const s = scores[item.key];
    if (s < 0 || s > item.full_score) {
      return res.status(400).json({
        error: `${item.name}分数必须在0-${item.full_score}之间`,
      });
    }
  }

  const total_score =
    scores.hygiene +
    scores.fire_safety +
    scores.food_safety +
    scores.public_security +
    scores.environmental;
  const deduction_points = 100 - total_score;

  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `
      INSERT INTO credit_inspection_records
      (business_id, inspector, inspection_date, hygiene_score, fire_safety_score,
       food_safety_score, public_security_score, environmental_score, total_score,
       deduction_points, problems, rectification_requirements)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        business_id,
        inspector,
        inspection_date,
        scores.hygiene,
        scores.fire_safety,
        scores.food_safety,
        scores.public_security,
        scores.environmental,
        total_score,
        deduction_points,
        problems || null,
        rectification_requirements || null,
      );

    let newCreditScore = business.credit_score - deduction_points;
    if (newCreditScore < 0) newCreditScore = 0;
    if (newCreditScore > 100) newCreditScore = 100;
    const newCreditLevel = getCreditLevel(newCreditScore);

    db.prepare(
      "UPDATE businesses SET credit_score = ?, credit_level = ? WHERE id = ?",
    ).run(newCreditScore, newCreditLevel, business_id);

    const autoDisposal = getDisposalLevel(newCreditScore);
    let disposalRecord = null;
    if (autoDisposal && business.operation_status === "normal") {
      const operationStatusMap = {
        talk: "talked",
        rectification: "rectifying",
        suspension: "suspended",
      };
      const reasonMap = {
        talk: `信用分降至${newCreditScore}分，触发约谈提醒`,
        rectification: `信用分降至${newCreditScore}分，需限期整改`,
        suspension: `信用分降至${newCreditScore}分，责令暂停经营`,
      };
      const defaultDeadline = autoDisposal === "rectification" ? 15 : null;
      const deadlineStr = defaultDeadline
        ? (() => {
            const d = new Date();
            d.setDate(d.getDate() + defaultDeadline);
            return d.toISOString().split("T")[0];
          })()
        : null;

      const dispResult = db
        .prepare(
          `
        INSERT INTO credit_disposal_records
        (business_id, disposal_level, current_credit_score, disposal_reason,
         disposer, disposal_date, deadline, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
        )
        .run(
          business_id,
          autoDisposal,
          newCreditScore,
          reasonMap[autoDisposal],
          inspector,
          inspection_date,
          deadlineStr,
          autoDisposal === "rectification" ? "rectifying" : "pending",
        );

      db.prepare(
        "UPDATE businesses SET operation_status = ? WHERE id = ?",
      ).run(operationStatusMap[autoDisposal], business_id);

      disposalRecord = db
        .prepare("SELECT * FROM credit_disposal_records WHERE id = ?")
        .get(dispResult.lastInsertRowid);
      disposalRecord.disposal_level_name = DISPOSAL_LEVEL_NAMES[disposalRecord.disposal_level];
    }

    return {
      inspection_id: result.lastInsertRowid,
      new_credit_score: newCreditScore,
      new_credit_level: newCreditLevel,
      auto_disposal: disposalRecord,
    };
  });

  try {
    const result = tx();
    const updated = getBusinessWithCredit(business_id);
    res.json({
      message:
        result.auto_disposal
          ? `检查完成，扣${deduction_points}分，信用分${result.new_credit_score}分，已触发${DISPOSAL_LEVEL_NAMES[result.auto_disposal.disposal_level]}`
          : `检查完成，扣${deduction_points}分，当前信用分${result.new_credit_score}分`,
      business: updated,
      inspection: db
        .prepare("SELECT * FROM credit_inspection_records WHERE id = ?")
        .get(result.inspection_id),
      auto_disposal: result.auto_disposal,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/inspections", (req, res) => {
  const { business_id, village, type, start_date, end_date, page = 1, per_page = 20 } = req.query;

  let sql = `
    SELECT cir.*, b.name as business_name, b.type, b.village, b.owner
    FROM credit_inspection_records cir
    JOIN businesses b ON b.id = cir.business_id
    WHERE 1=1
  `;
  const params = [];

  if (business_id) {
    sql += " AND cir.business_id = ?";
    params.push(Number(business_id));
  }
  if (village) {
    sql += " AND b.village = ?";
    params.push(village);
  }
  if (type) {
    sql += " AND b.type = ?";
    params.push(type);
  }
  if (start_date) {
    sql += " AND cir.inspection_date >= ?";
    params.push(start_date);
  }
  if (end_date) {
    sql += " AND cir.inspection_date <= ?";
    params.push(end_date);
  }

  const total = db
    .prepare(sql.replace(/SELECT cir\.[\s\S]*?FROM/, "SELECT COUNT(*) as cnt FROM"))
    .get(...params).cnt;

  sql += " ORDER BY cir.inspection_date DESC, cir.id DESC LIMIT ? OFFSET ?";
  params.push(Number(per_page), (Number(page) - 1) * Number(per_page));

  const records = db.prepare(sql).all(...params);
  for (const r of records) {
    r.type_name = TYPE_NAMES[r.type];
  }

  res.json({
    data: records,
    pagination: {
      page: Number(page),
      per_page: Number(per_page),
      total,
      total_pages: Math.ceil(total / Number(per_page)),
    },
  });
});

router.get("/inspections/:id", (req, res) => {
  const record = db
    .prepare(
      `
    SELECT cir.*, b.name as business_name, b.type, b.village, b.owner
    FROM credit_inspection_records cir
    JOIN businesses b ON b.id = cir.business_id
    WHERE cir.id = ?
  `,
    )
    .get(Number(req.params.id));
  if (!record) {
    return res.status(404).json({ error: "检查记录不存在" });
  }
  record.type_name = TYPE_NAMES[record.type];
  res.json(record);
});

router.post("/disposals", (req, res) => {
  const {
    business_id,
    disposal_level,
    disposal_reason,
    disposer,
    disposal_date,
    deadline,
  } = req.body;

  if (!business_id || !disposal_level || !disposal_reason || !disposer || !disposal_date) {
    return res.status(400).json({ error: "缺少必填字段" });
  }
  if (!["talk", "rectification", "suspension"].includes(disposal_level)) {
    return res.status(400).json({ error: "处置等级不正确" });
  }

  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(business_id);
  if (!business) {
    return res.status(404).json({ error: "经营户不存在" });
  }
  if (business.status !== "operating") {
    return res.status(400).json({ error: "只有正常经营的经营户才能进行信用处置" });
  }

  const operationStatusMap = {
    talk: "talked",
    rectification: "rectifying",
    suspension: "suspended",
  };

  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `
      INSERT INTO credit_disposal_records
      (business_id, disposal_level, current_credit_score, disposal_reason,
       disposer, disposal_date, deadline, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        business_id,
        disposal_level,
        business.credit_score,
        disposal_reason,
        disposer,
        disposal_date,
        deadline || null,
        disposal_level === "rectification" ? "rectifying" : "pending",
      );

    db.prepare(
      "UPDATE businesses SET operation_status = ? WHERE id = ?",
    ).run(operationStatusMap[disposal_level], business_id);

    return result.lastInsertRowid;
  });

  try {
    const id = tx();
    const updated = getBusinessWithCredit(business_id);
    const record = db.prepare("SELECT * FROM credit_disposal_records WHERE id = ?").get(id);
    record.disposal_level_name = DISPOSAL_LEVEL_NAMES[record.disposal_level];
    res.json({
      message: `已执行${DISPOSAL_LEVEL_NAMES[disposal_level]}处置`,
      business: updated,
      disposal: record,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/disposals", (req, res) => {
  const { business_id, village, type, disposal_level, status, page = 1, per_page = 20 } = req.query;

  let sql = `
    SELECT cdr.*, b.name as business_name, b.type, b.village, b.owner, b.credit_score, b.credit_level
    FROM credit_disposal_records cdr
    JOIN businesses b ON b.id = cdr.business_id
    WHERE 1=1
  `;
  const params = [];

  if (business_id) {
    sql += " AND cdr.business_id = ?";
    params.push(Number(business_id));
  }
  if (village) {
    sql += " AND b.village = ?";
    params.push(village);
  }
  if (type) {
    sql += " AND b.type = ?";
    params.push(type);
  }
  if (disposal_level) {
    sql += " AND cdr.disposal_level = ?";
    params.push(disposal_level);
  }
  if (status) {
    sql += " AND cdr.status = ?";
    params.push(status);
  }

  const total = db
    .prepare(sql.replace(/SELECT cdr\.[\s\S]*?FROM/, "SELECT COUNT(*) as cnt FROM"))
    .get(...params).cnt;

  sql += " ORDER BY cdr.disposal_date DESC, cdr.id DESC LIMIT ? OFFSET ?";
  params.push(Number(per_page), (Number(page) - 1) * Number(per_page));

  const records = db.prepare(sql).all(...params);
  for (const r of records) {
    r.type_name = TYPE_NAMES[r.type];
    r.disposal_level_name = DISPOSAL_LEVEL_NAMES[r.disposal_level];
    r.status_name = {
      pending: "待处理",
      rectifying: "整改中",
      completed: "已完成",
      failed: "未通过",
    }[r.status];
  }

  res.json({
    data: records,
    pagination: {
      page: Number(page),
      per_page: Number(per_page),
      total,
      total_pages: Math.ceil(total / Number(per_page)),
    },
  });
});

router.get("/disposals/:id", (req, res) => {
  const record = db
    .prepare(
      `
    SELECT cdr.*, b.name as business_name, b.type, b.village, b.owner
    FROM credit_disposal_records cdr
    JOIN businesses b ON b.id = cdr.business_id
    WHERE cdr.id = ?
  `,
    )
    .get(Number(req.params.id));
  if (!record) {
    return res.status(404).json({ error: "处置记录不存在" });
  }
  record.type_name = TYPE_NAMES[record.type];
  record.disposal_level_name = DISPOSAL_LEVEL_NAMES[record.disposal_level];
  record.status_name = {
    pending: "待处理",
    rectifying: "整改中",
    completed: "已完成",
    failed: "未通过",
  }[record.status];
  record.rectification_records = db
    .prepare(
      "SELECT * FROM credit_rectification_records WHERE disposal_id = ? ORDER BY rectification_date DESC, id DESC",
    )
    .all(record.id);
  res.json(record);
});

router.post("/disposals/:id/rectification", (req, res) => {
  const disposalId = Number(req.params.id);
  const { rectification_content, rectifier, rectification_date } = req.body;

  if (!rectification_content || !rectifier || !rectification_date) {
    return res.status(400).json({ error: "缺少必填字段：整改内容、整改人、整改日期" });
  }

  const disposal = db
    .prepare("SELECT * FROM credit_disposal_records WHERE id = ?")
    .get(disposalId);
  if (!disposal) {
    return res.status(404).json({ error: "处置记录不存在" });
  }
  if (!["pending", "rectifying"].includes(disposal.status)) {
    return res.status(400).json({ error: "当前处置状态不可登记整改" });
  }

  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `
      INSERT INTO credit_rectification_records
      (disposal_id, business_id, rectification_content, rectifier, rectification_date)
      VALUES (?, ?, ?, ?, ?)
    `,
      )
      .run(
        disposalId,
        disposal.business_id,
        rectification_content,
        rectifier,
        rectification_date,
      );

    db.prepare("UPDATE credit_disposal_records SET status = 'rectifying' WHERE id = ?").run(
      disposalId,
    );

    return result.lastInsertRowid;
  });

  try {
    const id = tx();
    const updatedDisposal = db.prepare("SELECT * FROM credit_disposal_records WHERE id = ?").get(disposalId);
    updatedDisposal.disposal_level_name = DISPOSAL_LEVEL_NAMES[updatedDisposal.disposal_level];
    const rectRecord = db
      .prepare("SELECT * FROM credit_rectification_records WHERE id = ?")
      .get(id);
    res.json({
      message: "整改情况已登记，待复查",
      disposal: updatedDisposal,
      rectification: rectRecord,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/rectifications/:id/recheck", (req, res) => {
  const rectId = Number(req.params.id);
  const { recheck_inspector, recheck_date, recheck_result, recheck_comment, restored_points } =
    req.body;

  if (!recheck_inspector || !recheck_date || !recheck_result) {
    return res.status(400).json({ error: "缺少必填字段：复查人、复查日期、复查结果" });
  }
  if (!["pass", "fail"].includes(recheck_result)) {
    return res.status(400).json({ error: "复查结果应为 pass 或 fail" });
  }

  const rectRecord = db
    .prepare("SELECT * FROM credit_rectification_records WHERE id = ?")
    .get(rectId);
  if (!rectRecord) {
    return res.status(404).json({ error: "整改记录不存在" });
  }
  if (rectRecord.recheck_result) {
    return res.status(400).json({ error: "该整改已完成复查，不可重复复查" });
  }

  const disposal = db
    .prepare("SELECT * FROM credit_disposal_records WHERE id = ?")
    .get(rectRecord.disposal_id);
  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(disposal.business_id);

  const restorePts = recheck_result === "pass" ? Math.max(0, Number(restored_points) || 0) : 0;

  const tx = db.transaction(() => {
    db.prepare(
      `
      UPDATE credit_rectification_records
      SET recheck_inspector = ?, recheck_date = ?, recheck_result = ?,
          recheck_comment = ?, restored_points = ?
      WHERE id = ?
    `,
    ).run(
      recheck_inspector,
      recheck_date,
      recheck_result,
      recheck_comment || null,
      restorePts,
      rectId,
    );

    const disposalStatus = recheck_result === "pass" ? "completed" : "failed";
    db.prepare("UPDATE credit_disposal_records SET status = ? WHERE id = ?").run(
      disposalStatus,
      disposal.id,
    );

    if (recheck_result === "pass") {
      let newScore = business.credit_score + restorePts;
      if (newScore > 100) newScore = 100;
      const newLevel = getCreditLevel(newScore);
      db.prepare(
        "UPDATE businesses SET credit_score = ?, credit_level = ?, operation_status = 'normal' WHERE id = ?",
      ).run(newScore, newLevel, business.id);
    } else if (disposal.disposal_level === "suspension") {
      db.prepare(
        "UPDATE businesses SET operation_status = 'suspended' WHERE id = ?",
      ).run(business.id);
    }

    const otherActiveDisposals = db
      .prepare(
        `
      SELECT COUNT(*) as cnt FROM credit_disposal_records
      WHERE business_id = ? AND id != ? AND status IN ('pending', 'rectifying')
    `,
      )
      .get(business.id, disposal.id).cnt;

    if (otherActiveDisposals === 0 && recheck_result === "fail") {
      if (disposal.disposal_level === "talk") {
        db.prepare(
          "UPDATE businesses SET operation_status = 'talked' WHERE id = ?",
        ).run(business.id);
      } else if (disposal.disposal_level === "rectification") {
        db.prepare(
          "UPDATE businesses SET operation_status = 'rectifying' WHERE id = ?",
        ).run(business.id);
      }
    }
  });

  try {
    tx();
    const updatedBusiness = getBusinessWithCredit(business.id);
    const updatedRect = db
      .prepare("SELECT * FROM credit_rectification_records WHERE id = ?")
      .get(rectId);
    res.json({
      message:
        recheck_result === "pass"
          ? `复查合格，恢复信用分${restorePts}分，已解除经营限制`
          : "复查不合格，继续执行限制措施",
      business: updatedBusiness,
      rectification: updatedRect,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/public-board/red", (req, res) => {
  const { village, limit = 10 } = req.query;

  let sql = `
    SELECT id, name, type, village, owner, credit_score, credit_level, open_date
    FROM businesses
    WHERE status = 'operating' AND operation_status = 'normal' AND credit_level = 'A'
  `;
  const params = [];
  if (village) {
    sql += " AND village = ?";
    params.push(village);
  }
  sql += " ORDER BY credit_score DESC, open_date DESC LIMIT ?";
  params.push(Number(limit));

  const rows = db.prepare(sql).all(...params);
  for (const r of rows) {
    r.type_name = TYPE_NAMES[r.type];
    r.credit_level_name = "信用优秀";
  }

  res.json({ board: "红榜", data: rows });
});

router.get("/public-board/black", (req, res) => {
  const { village, limit = 10 } = req.query;

  let sql = `
    SELECT b.id, b.name, b.type, b.village, b.owner, b.credit_score, b.credit_level,
           b.operation_status, b.open_date,
           cdr.disposal_level, cdr.disposal_reason, cdr.disposal_date
    FROM businesses b
    LEFT JOIN credit_disposal_records cdr ON cdr.id = (
      SELECT id FROM credit_disposal_records
      WHERE business_id = b.id ORDER BY disposal_date DESC LIMIT 1
    )
    WHERE b.status = 'operating' AND (b.credit_level = 'D' OR b.operation_status IN ('rectifying', 'suspended'))
  `;
  const params = [];
  if (village) {
    sql += " AND b.village = ?";
    params.push(village);
  }
  sql += " ORDER BY b.credit_score ASC, b.open_date DESC LIMIT ?";
  params.push(Number(limit));

  const rows = db.prepare(sql).all(...params);
  for (const r of rows) {
    r.type_name = TYPE_NAMES[r.type];
    r.credit_level_name = {
      A: "信用优秀",
      B: "信用良好",
      C: "信用一般",
      D: "信用较差",
    }[r.credit_level];
    r.operation_status_name = OPERATION_STATUS_NAMES[r.operation_status];
    if (r.disposal_level) {
      r.disposal_level_name = DISPOSAL_LEVEL_NAMES[r.disposal_level];
    }
  }

  res.json({ board: "黑榜", data: rows });
});

router.get("/public-board", (req, res) => {
  const { village, limit = 10 } = req.query;

  let redSql = `
    SELECT id, name, type, village, owner, credit_score, credit_level, open_date
    FROM businesses
    WHERE status = 'operating' AND operation_status = 'normal' AND credit_level = 'A'
  `;
  let blackSql = `
    SELECT b.id, b.name, b.type, b.village, b.owner, b.credit_score, b.credit_level,
           b.operation_status, b.open_date,
           cdr.disposal_level, cdr.disposal_reason, cdr.disposal_date
    FROM businesses b
    LEFT JOIN credit_disposal_records cdr ON cdr.id = (
      SELECT id FROM credit_disposal_records
      WHERE business_id = b.id ORDER BY disposal_date DESC LIMIT 1
    )
    WHERE b.status = 'operating' AND (b.credit_level = 'D' OR b.operation_status IN ('rectifying', 'suspended'))
  `;
  const params = [];
  if (village) {
    redSql += " AND village = ?";
    blackSql += " AND b.village = ?";
    params.push(village);
  }
  const limitNum = Number(limit);
  redSql += " ORDER BY credit_score DESC, open_date DESC LIMIT ?";
  blackSql += " ORDER BY b.credit_score ASC, b.open_date DESC LIMIT ?";

  const red = db.prepare(redSql).all(...params, limitNum);
  const black = db.prepare(blackSql).all(...params, limitNum);

  for (const r of red) {
    r.type_name = TYPE_NAMES[r.type];
    r.credit_level_name = "信用优秀";
  }
  for (const r of black) {
    r.type_name = TYPE_NAMES[r.type];
    r.credit_level_name = {
      A: "信用优秀",
      B: "信用良好",
      C: "信用一般",
      D: "信用较差",
    }[r.credit_level];
    r.operation_status_name = OPERATION_STATUS_NAMES[r.operation_status];
    if (r.disposal_level) {
      r.disposal_level_name = DISPOSAL_LEVEL_NAMES[r.disposal_level];
    }
  }

  res.json({
    red_board: { board: "红榜", data: red },
    black_board: { board: "黑榜", data: black },
  });
});

router.get("/businesses/:id", (req, res) => {
  const business = getBusinessWithCredit(Number(req.params.id));
  if (!business) {
    return res.status(404).json({ error: "经营户不存在" });
  }
  res.json(business);
});

module.exports = router;
