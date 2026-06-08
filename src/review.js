const express = require("express");
const { db } = require("./db");

const router = express.Router();

const STAGE_ORDER = {
  material_acceptance: 1,
  on_site_check: 2,
  license_verification: 3,
};

const STAGE_NAMES = {
  material_acceptance: "材料受理",
  on_site_check: "现场核查",
  license_verification: "证照核验",
};

const NEXT_STAGE = {
  material_acceptance: "on_site_check",
  on_site_check: "license_verification",
  license_verification: null,
};

router.post("/:id/review", (req, res) => {
  const id = Number(req.params.id);
  const { stage, result, reason, reviewer } = req.body;

  if (!stage || !result || !reviewer) {
    return res.status(400).json({ error: "缺少必填字段：阶段、结果、审核人" });
  }

  if (
    !["material_acceptance", "on_site_check", "license_verification"].includes(
      stage,
    )
  ) {
    return res.status(400).json({ error: "审核阶段不正确" });
  }

  if (!["pass", "reject"].includes(result)) {
    return res
      .status(400)
      .json({ error: "审核结果不正确，应为 pass 或 reject" });
  }

  if (result === "reject" && !reason) {
    return res.status(400).json({ error: "审核退回必须说明原因" });
  }

  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
  if (!business) {
    return res.status(404).json({ error: "经营户不存在" });
  }

  if (business.status !== "pending") {
    return res
      .status(400)
      .json({ error: `当前状态为"${business.status}"，不能进行审核` });
  }

  if (business.current_stage !== stage) {
    return res.status(400).json({
      error: `当前审核阶段为${business.current_stage ? STAGE_NAMES[business.current_stage] : "无"}，不能进行${STAGE_NAMES[stage]}`,
    });
  }

  const currentStageOrder = STAGE_ORDER[stage];
  const passedRecords = db
    .prepare(
      "SELECT stage, result FROM review_records WHERE business_id = ? AND result = 'pass' ORDER BY reviewed_at",
    )
    .all(id);

  for (let i = 1; i < currentStageOrder; i++) {
    const expectedStage = Object.keys(STAGE_ORDER).find(
      (k) => STAGE_ORDER[k] === i,
    );
    const hasPassed = passedRecords.some((r) => r.stage === expectedStage);
    if (!hasPassed) {
      return res.status(400).json({
        error: `前置环节${STAGE_NAMES[expectedStage]}未通过，不能进行${STAGE_NAMES[stage]}`,
      });
    }
  }

  const tx = db.transaction(() => {
    db.prepare(
      `
      INSERT INTO review_records (business_id, stage, result, reason, reviewer)
      VALUES (?, ?, ?, ?, ?)
    `,
    ).run(id, stage, result, reason, reviewer);

    if (result === "pass") {
      const nextStage = NEXT_STAGE[stage];
      if (nextStage) {
        db.prepare("UPDATE businesses SET current_stage = ? WHERE id = ?").run(
          nextStage,
          id,
        );
      } else {
        const allStages = Object.keys(STAGE_ORDER);
        let allPassed = true;
        for (const s of allStages) {
          const passed = db
            .prepare(
              "SELECT COUNT(*) as cnt FROM review_records WHERE business_id = ? AND stage = ? AND result = 'pass'",
            )
            .get(id, s).cnt;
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
        ).run(id);
      }
    } else {
      db.prepare("UPDATE businesses SET status = 'rejected' WHERE id = ?").run(
        id,
      );
    }
  });

  try {
    tx();
    const updated = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
    const records = db
      .prepare(
        "SELECT * FROM review_records WHERE business_id = ? ORDER BY reviewed_at DESC",
      )
      .all(id);

    res.json({
      message:
        result === "pass"
          ? NEXT_STAGE[stage]
            ? `${STAGE_NAMES[stage]}通过，进入${STAGE_NAMES[NEXT_STAGE[stage]]}`
            : "所有审核通过，已转为正常经营"
          : `${STAGE_NAMES[stage]}未通过，已退回，请补正材料后重新提交`,
      business: updated,
      review_records: records,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/resubmit", (req, res) => {
  const id = Number(req.params.id);
  const { reviewer } = req.body;

  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
  if (!business) {
    return res.status(404).json({ error: "经营户不存在" });
  }

  if (business.status !== "rejected") {
    return res.status(400).json({ error: "只有已退回的申请才能重新提交" });
  }

  const lastRejectRecord = db
    .prepare(
      `
      SELECT stage FROM review_records 
      WHERE business_id = ? AND result = 'reject' 
      ORDER BY reviewed_at DESC LIMIT 1
    `,
    )
    .get(id);

  const resubmitStage = lastRejectRecord
    ? lastRejectRecord.stage
    : "material_acceptance";

  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE businesses SET status = 'pending', current_stage = ? WHERE id = ?",
    ).run(resubmitStage, id);
  });

  try {
    tx();
    const updated = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
    res.json({
      message: `已重新提交备案申请，回到${STAGE_NAMES[resubmitStage]}环节`,
      business: updated,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/stages", (req, res) => {
  res.json({
    stages: [
      { key: "material_acceptance", name: "材料受理", order: 1 },
      { key: "on_site_check", name: "现场核查", order: 2 },
      { key: "license_verification", name: "证照核验", order: 3 },
    ],
    statuses: [
      { key: "pending", name: "审核中" },
      { key: "operating", name: "正常经营" },
      { key: "rejected", name: "已退回" },
    ],
    types: [
      { key: "homestay", name: "民宿" },
      { key: "restaurant", name: "特色餐饮" },
      { key: "fisherman", name: "渔家乐" },
    ],
  });
});

router.get("/pending", (req, res) => {
  const { stage } = req.query;

  let sql = "SELECT * FROM businesses WHERE status = 'pending'";
  const params = [];

  if (stage) {
    sql += " AND current_stage = ?";
    params.push(stage);
  }
  sql += " ORDER BY created_at DESC";

  const businesses = db.prepare(sql).all(...params);

  for (const b of businesses) {
    if (b.type === "homestay") {
      b.homestay_detail = db
        .prepare("SELECT * FROM homestay_details WHERE business_id = ?")
        .get(b.id);
    } else if (b.type === "restaurant") {
      b.restaurant_detail = db
        .prepare("SELECT * FROM restaurant_details WHERE business_id = ?")
        .get(b.id);
    }
    b.stage_name = STAGE_NAMES[b.current_stage] || "";
  }

  res.json(businesses);
});

module.exports = router;
