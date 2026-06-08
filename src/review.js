const express = require("express");
const { db } = require("./db");
const {
  getStageName,
  processReview,
  processResubmit,
  getAllStages,
  getAllStatuses,
  getAllTypes,
} = require("./reviewStateMachine");

const router = express.Router();

router.post("/:id/review", (req, res) => {
  const id = Number(req.params.id);
  const { stage, result, reason, reviewer } = req.body;

  const resultData = processReview(id, { stage, result, reason, reviewer });

  if (!resultData.success) {
    return res.status(resultData.statusCode).json({ error: resultData.error });
  }

  res.json(resultData.data);
});

router.post("/:id/resubmit", (req, res) => {
  const id = Number(req.params.id);

  const resultData = processResubmit(id);

  if (!resultData.success) {
    return res.status(resultData.statusCode).json({ error: resultData.error });
  }

  res.json(resultData.data);
});

router.get("/stages", (req, res) => {
  res.json({
    stages: getAllStages(),
    statuses: getAllStatuses(),
    types: getAllTypes(),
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
    b.stage_name = getStageName(b.current_stage) || "";
  }

  res.json(businesses);
});

module.exports = router;
