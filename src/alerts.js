const express = require("express");
const { db } = require("./db");

const router = express.Router();

router.get("/homestays/near-capacity", (req, res) => {
  const threshold = Number(req.query.threshold) || 85;
  const today = new Date().toISOString().split("T")[0];

  const rows = db
    .prepare(
      `
    SELECT 
      b.id, b.name, b.village, b.owner, b.capacity,
      hd.approved_beds,
      AVG(o.occupied_beds) as avg_occupied,
      MAX(o.occupied_beds) as max_occupied
    FROM businesses b
    JOIN homestay_details hd ON hd.business_id = b.id
    LEFT JOIN occupancy_records o ON o.business_id = b.id
    WHERE b.type = 'homestay' AND b.status = 'operating'
      AND o.check_date >= DATE(?, '-6 days')
    GROUP BY b.id
    HAVING (MAX(o.occupied_beds) * 100.0 / hd.approved_beds) >= ?
    ORDER BY (MAX(o.occupied_beds) * 100.0 / hd.approved_beds) DESC
  `,
    )
    .all(today, threshold);

  const result = rows.map((r) => {
    const ratio = Number(
      ((r.max_occupied * 100.0) / r.approved_beds).toFixed(1),
    );
    let level;
    if (ratio >= 95) level = "critical";
    else if (ratio >= 90) level = "warning";
    else level = "attention";

    return {
      id: r.id,
      name: r.name,
      village: r.village,
      owner: r.owner,
      room_count: r.capacity,
      approved_beds: r.approved_beds,
      avg_occupied_last_7_days: Number(r.avg_occupied.toFixed(0)),
      max_occupied_last_7_days: r.max_occupied,
      occupancy_ratio: ratio,
      alert_level: level,
      alert_message: getAlertMessage(level, r.name, ratio),
    };
  });

  res.json({
    threshold,
    count: result.length,
    data: result,
  });
});

function getAlertMessage(level, name, ratio) {
  switch (level) {
    case "critical":
      return `${name}近7日最高入住率达${ratio}%，已接近满负荷，建议增加保洁及服务人员配置，避免超员接待`;
    case "warning":
      return `${name}近7日最高入住率达${ratio}%，入住率较高，接待压力较大，建议提前做好准备`;
    case "attention":
      return `${name}近7日最高入住率达${ratio}%，入住率偏高，请注意关注后续预订情况`;
    default:
      return "";
  }
}

router.post("/homestays/:id/occupancy", (req, res) => {
  const id = Number(req.params.id);
  const { check_date, occupied_beds } = req.body;

  if (!check_date || occupied_beds === undefined) {
    return res
      .status(400)
      .json({ error: "缺少必填字段：check_date 和 occupied_beds" });
  }

  const business = db
    .prepare(
      "SELECT * FROM businesses WHERE id = ? AND type = 'homestay' AND status = 'operating'",
    )
    .get(id);
  if (!business) {
    return res.status(404).json({ error: "正常经营的民宿不存在" });
  }

  const detail = db
    .prepare("SELECT * FROM homestay_details WHERE business_id = ?")
    .get(id);

  const existing = db
    .prepare(
      "SELECT * FROM occupancy_records WHERE business_id = ? AND check_date = ?",
    )
    .get(id, check_date);

  if (existing) {
    db.prepare(
      "UPDATE occupancy_records SET occupied_beds = ? WHERE id = ?",
    ).run(occupied_beds, existing.id);
  } else {
    db.prepare(
      "INSERT INTO occupancy_records (business_id, check_date, occupied_beds) VALUES (?, ?, ?)",
    ).run(id, check_date, occupied_beds);
  }

  const ratio = Number(
    ((occupied_beds * 100.0) / detail.approved_beds).toFixed(1),
  );
  const isNearCapacity = ratio >= 85;

  res.json({
    message: "入住数据已记录",
    check_date,
    occupied_beds,
    approved_beds: detail.approved_beds,
    occupancy_ratio: ratio,
    is_near_capacity: isNearCapacity,
    alert: isNearCapacity
      ? "入住率已达" + ratio + "%，请注意接待能力接近上限"
      : null,
  });
});

router.get("/homestays/:id/occupancy", (req, res) => {
  const id = Number(req.params.id);
  const days = Number(req.query.days) || 7;

  const business = db
    .prepare("SELECT * FROM businesses WHERE id = ? AND type = 'homestay'")
    .get(id);
  if (!business) {
    return res.status(404).json({ error: "民宿不存在" });
  }

  const detail = db
    .prepare("SELECT * FROM homestay_details WHERE business_id = ?")
    .get(id);

  const records = db
    .prepare(
      `
    SELECT check_date, occupied_beds
    FROM occupancy_records
    WHERE business_id = ?
    ORDER BY check_date DESC
    LIMIT ?
  `,
    )
    .all(id, days);

  const data = records.map((r) => ({
    check_date: r.check_date,
    occupied_beds: r.occupied_beds,
    occupancy_ratio: detail
      ? Number(((r.occupied_beds * 100.0) / detail.approved_beds).toFixed(1))
      : 0,
  }));

  res.json({
    business_id: id,
    business_name: business.name,
    approved_beds: detail ? detail.approved_beds : 0,
    records: data,
  });
});

module.exports = router;
