const { db } = require("./db");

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

const STAGE_KEYS = Object.keys(STAGE_ORDER);

function getAllStages() {
  return [
    { key: "material_acceptance", name: "材料受理", order: 1 },
    { key: "on_site_check", name: "现场核查", order: 2 },
    { key: "license_verification", name: "证照核验", order: 3 },
  ];
}

function getAllStatuses() {
  return [
    { key: "pending", name: "审核中" },
    { key: "operating", name: "正常经营" },
    { key: "rejected", name: "已退回" },
  ];
}

function getAllTypes() {
  return [
    { key: "homestay", name: "民宿" },
    { key: "restaurant", name: "特色餐饮" },
    { key: "fisherman", name: "渔家乐" },
  ];
}

function getStageName(stage) {
  return STAGE_NAMES[stage] || "";
}

function validateReviewInput({ stage, result, reason, reviewer }) {
  const errors = [];

  if (!stage || !result || !reviewer) {
    errors.push("缺少必填字段：阶段、结果、审核人");
  }

  if (stage && !STAGE_KEYS.includes(stage)) {
    errors.push("审核阶段不正确");
  }

  if (result && !["pass", "reject"].includes(result)) {
    errors.push("审核结果不正确，应为 pass 或 reject");
  }

  if (result === "reject" && !reason) {
    errors.push("审核退回必须说明原因");
  }

  return errors;
}

function validateBusinessForReview(business, stage) {
  const errors = [];

  if (!business) {
    errors.push("经营户不存在");
    return errors;
  }

  if (business.status !== "pending") {
    errors.push(`当前状态为"${business.status}"，不能进行审核`);
    return errors;
  }

  if (business.current_stage !== stage) {
    const currentName = business.current_stage
      ? getStageName(business.current_stage)
      : "无";
    errors.push(`当前审核阶段为${currentName}，不能进行${getStageName(stage)}`);
    return errors;
  }

  return errors;
}

function validatePrerequisiteStages(businessId, stage) {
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

function insertReviewRecord(businessId, stage, result, reason, reviewer) {
  db.prepare(
    `
    INSERT INTO review_records (business_id, stage, result, reason, reviewer)
    VALUES (?, ?, ?, ?, ?)
  `,
  ).run(businessId, stage, result, reason, reviewer);
}

function advanceToNextStage(businessId, stage) {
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
    return {
      message: "所有审核通过，已转为正常经营",
    };
  }
}

function rejectApplication(businessId, stage) {
  db.prepare("UPDATE businesses SET status = 'rejected' WHERE id = ?").run(
    businessId,
  );
  return {
    message: `${getStageName(stage)}未通过，已退回，请补正材料后重新提交`,
  };
}

function processReview(businessId, { stage, result, reason, reviewer }) {
  const inputErrors = validateReviewInput({ stage, result, reason, reviewer });
  if (inputErrors.length > 0) {
    return { success: false, statusCode: 400, error: inputErrors[0] };
  }

  const business = db
    .prepare("SELECT * FROM businesses WHERE id = ?")
    .get(businessId);
  const businessErrors = validateBusinessForReview(business, stage);
  if (businessErrors.length > 0) {
    return { success: false, statusCode: 404, error: businessErrors[0] };
  }

  const prerequisiteError = validatePrerequisiteStages(businessId, stage);
  if (prerequisiteError) {
    return { success: false, statusCode: 400, error: prerequisiteError };
  }

  let message = "";
  const tx = db.transaction(() => {
    insertReviewRecord(businessId, stage, result, reason, reviewer);
    if (result === "pass") {
      const advanceResult = advanceToNextStage(businessId, stage);
      message = advanceResult.message;
    } else {
      const rejectResult = rejectApplication(businessId, stage);
      message = rejectResult.message;
    }
  });

  try {
    tx();
    const updated = db
      .prepare("SELECT * FROM businesses WHERE id = ?")
      .get(businessId);
    const records = db
      .prepare(
        "SELECT * FROM review_records WHERE business_id = ? ORDER BY reviewed_at DESC",
      )
      .all(businessId);

    return {
      success: true,
      data: {
        message,
        business: updated,
        review_records: records,
      },
    };
  } catch (err) {
    return { success: false, statusCode: 500, error: err.message };
  }
}

function getResubmitStage(businessId) {
  const lastRejectRecord = db
    .prepare(
      `
      SELECT stage FROM review_records 
      WHERE business_id = ? AND result = 'reject' 
      ORDER BY reviewed_at DESC LIMIT 1
    `,
    )
    .get(businessId);

  return lastRejectRecord ? lastRejectRecord.stage : "material_acceptance";
}

function processResubmit(businessId) {
  const business = db
    .prepare("SELECT * FROM businesses WHERE id = ?")
    .get(businessId);
  if (!business) {
    return { success: false, statusCode: 404, error: "经营户不存在" };
  }

  if (business.status !== "rejected") {
    return {
      success: false,
      statusCode: 400,
      error: "只有已退回的申请才能重新提交",
    };
  }

  const resubmitStage = getResubmitStage(businessId);

  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE businesses SET status = 'pending', current_stage = ? WHERE id = ?",
    ).run(resubmitStage, businessId);
  });

  try {
    tx();
    const updated = db
      .prepare("SELECT * FROM businesses WHERE id = ?")
      .get(businessId);
    return {
      success: true,
      data: {
        message: `已重新提交备案申请，回到${getStageName(resubmitStage)}环节`,
        business: updated,
      },
    };
  } catch (err) {
    return { success: false, statusCode: 500, error: err.message };
  }
}

module.exports = {
  STAGE_ORDER,
  STAGE_NAMES,
  NEXT_STAGE,
  STAGE_KEYS,
  getAllStages,
  getAllStatuses,
  getAllTypes,
  getStageName,
  validateReviewInput,
  validateBusinessForReview,
  validatePrerequisiteStages,
  processReview,
  processResubmit,
  getResubmitStage,
};
