const express = require("express");
const { db } = require("./db");

const router = express.Router();

const TYPE_NAMES = {
  homestay: "民宿",
  restaurant: "特色餐饮",
  fisherman: "渔家乐",
};

router.get("/overview", (req, res) => {
  const currentYear = new Date().getFullYear();
  const threeYearsAgoStr = new Date(new Date().setFullYear(currentYear - 3))
    .toISOString()
    .split("T")[0];
  const currentYearStr = String(currentYear);

  const totalHomestays = db
    .prepare("SELECT COUNT(*) as cnt FROM businesses WHERE type = 'homestay'")
    .get().cnt;
  const totalRestaurants = db
    .prepare("SELECT COUNT(*) as cnt FROM businesses WHERE type = 'restaurant'")
    .get().cnt;
  const totalFishermen = db
    .prepare("SELECT COUNT(*) as cnt FROM businesses WHERE type = 'fisherman'")
    .get().cnt;
  const totalAll = totalHomestays + totalRestaurants + totalFishermen;

  const totalOperating = db
    .prepare(
      "SELECT COUNT(*) as cnt FROM businesses WHERE status = 'operating'",
    )
    .get().cnt;
  const totalPending = db
    .prepare("SELECT COUNT(*) as cnt FROM businesses WHERE status = 'pending'")
    .get().cnt;
  const totalRejected = db
    .prepare("SELECT COUNT(*) as cnt FROM businesses WHERE status = 'rejected'")
    .get().cnt;

  const newLast3Years = db
    .prepare(
      `
    SELECT COUNT(DISTINCT b.id) as cnt FROM businesses b
    LEFT JOIN review_records rr ON rr.business_id = b.id 
      AND rr.stage = 'license_verification' AND rr.result = 'pass'
    WHERE b.status = 'operating'
      AND COALESCE(
        (SELECT MAX(reviewed_at) FROM review_records 
         WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
        b.created_at
      ) >= ?
  `,
    )
    .get(threeYearsAgoStr).cnt;

  const newThisYear = db
    .prepare(
      `
    SELECT COUNT(DISTINCT b.id) as cnt FROM businesses b
    LEFT JOIN review_records rr ON rr.business_id = b.id 
      AND rr.stage = 'license_verification' AND rr.result = 'pass'
    WHERE b.status = 'operating'
      AND strftime('%Y', COALESCE(
        (SELECT MAX(reviewed_at) FROM review_records 
         WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
        b.created_at
      )) = ?
  `,
    )
    .get(currentYearStr).cnt;

  const avgCapacity = db
    .prepare(
      `
    SELECT AVG(capacity) as avg_cap FROM businesses WHERE status = 'operating'
  `,
    )
    .get().avg_cap;

  const avgHomestayBeds = db
    .prepare(
      `
    SELECT AVG(hd.approved_beds) as avg_beds 
    FROM homestay_details hd
    JOIN businesses b ON b.id = hd.business_id
    WHERE b.status = 'operating'
  `,
    )
    .get().avg_beds;

  const avgRestaurantSeats = db
    .prepare(
      `
    SELECT AVG(b.capacity) as avg_seats
    FROM businesses b
    WHERE b.type = 'restaurant' AND b.status = 'operating'
  `,
    )
    .get().avg_seats;

  res.json({
    total: {
      all: totalAll,
      homestays: totalHomestays,
      restaurants: totalRestaurants,
      fishermen: totalFishermen,
    },
    status_breakdown: {
      operating: totalOperating,
      pending: totalPending,
      rejected: totalRejected,
    },
    new_businesses: {
      last_3_years: newLast3Years,
      last_3_years_ratio:
        totalAll > 0
          ? Number(((newLast3Years / totalAll) * 100).toFixed(1))
          : 0,
      this_year: newThisYear,
      this_year_ratio:
        totalAll > 0 ? Number(((newThisYear / totalAll) * 100).toFixed(1)) : 0,
    },
    average_scale: {
      overall_capacity: avgCapacity ? Number(avgCapacity.toFixed(1)) : 0,
      homestay_beds: avgHomestayBeds ? Number(avgHomestayBeds.toFixed(1)) : 0,
      restaurant_seats: avgRestaurantSeats
        ? Number(avgRestaurantSeats.toFixed(1))
        : 0,
    },
  });
});

router.get("/by-type", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT type, COUNT(*) as count, AVG(capacity) as avg_capacity
    FROM businesses
    GROUP BY type
  `,
    )
    .all();

  const total = rows.reduce((sum, r) => sum + r.count, 0);

  const result = rows.map((r) => ({
    type: r.type,
    type_name: TYPE_NAMES[r.type],
    count: r.count,
    ratio: total > 0 ? Number(((r.count / total) * 100).toFixed(1)) : 0,
    avg_capacity: Number(r.avg_capacity.toFixed(1)),
  }));

  res.json({ data: result, total });
});

router.get("/by-village", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT village, type, COUNT(*) as count
    FROM businesses
    GROUP BY village, type
    ORDER BY village, type
  `,
    )
    .all();

  const villageMap = {};
  for (const r of rows) {
    if (!villageMap[r.village]) {
      villageMap[r.village] = { village: r.village, types: {}, total: 0 };
    }
    villageMap[r.village].types[r.type] = r.count;
    villageMap[r.village].total += r.count;
  }

  const villages = db
    .prepare("SELECT DISTINCT village FROM businesses ORDER BY village")
    .all()
    .map((r) => r.village);

  const result = villages.map((v) => {
    const info = villageMap[v] || { village: v, types: {}, total: 0 };
    return {
      village: v,
      total: info.total,
      homestays: info.types.homestay || 0,
      restaurants: info.types.restaurant || 0,
      fishermen: info.types.fisherman || 0,
    };
  });

  res.json(result);
});

router.get("/by-year", (req, res) => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let y = currentYear - 5; y <= currentYear; y++) {
    years.push(y);
  }

  const result = [];
  for (const year of years) {
    const row = db
      .prepare(
        `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN type = 'homestay' THEN 1 ELSE 0 END) as homestays,
        SUM(CASE WHEN type = 'restaurant' THEN 1 ELSE 0 END) as restaurants,
        SUM(CASE WHEN type = 'fisherman' THEN 1 ELSE 0 END) as fishermen
      FROM businesses b
      WHERE status = 'operating'
        AND strftime('%Y', COALESCE(
          (SELECT MAX(reviewed_at) FROM review_records 
           WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
          b.created_at
        )) = ?
    `,
      )
      .get(String(year));

    result.push({
      year,
      is_current_year: year === currentYear,
      is_last_3_years: year >= currentYear - 2,
      ...row,
    });
  }

  res.json(result);
});

router.get("/village-profile/:village", (req, res) => {
  const village = req.params.village;

  const basic = db
    .prepare(
      `
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN type = 'homestay' THEN 1 ELSE 0 END) as homestays,
      SUM(CASE WHEN type = 'restaurant' THEN 1 ELSE 0 END) as restaurants,
      SUM(CASE WHEN type = 'fisherman' THEN 1 ELSE 0 END) as fishermen,
      SUM(CASE WHEN status = 'operating' THEN 1 ELSE 0 END) as operating,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
      AVG(capacity) as avg_capacity,
      AVG(CASE WHEN status = 'operating' THEN credit_score ELSE NULL END) as avg_credit_score,
      SUM(CASE WHEN operation_status = 'rectifying' THEN 1 ELSE 0 END) as rectifying_count,
      SUM(CASE WHEN operation_status = 'suspended' THEN 1 ELSE 0 END) as suspended_count
    FROM businesses 
    WHERE village = ?
  `,
    )
    .get(village);

  const currentYear = new Date().getFullYear();
  const threeYearsAgoStr = new Date(new Date().setFullYear(currentYear - 3))
    .toISOString()
    .split("T")[0];
  const currentYearStr = String(currentYear);

  const newThisYear = db
    .prepare(
      `
    SELECT COUNT(DISTINCT b.id) as cnt FROM businesses b
    WHERE b.village = ? AND b.status = 'operating'
      AND strftime('%Y', COALESCE(
        (SELECT MAX(reviewed_at) FROM review_records 
         WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
        b.created_at
      )) = ?
  `,
    )
    .get(village, currentYearStr).cnt;

  const newLast3Years = db
    .prepare(
      `
    SELECT COUNT(DISTINCT b.id) as cnt FROM businesses b
    WHERE b.village = ? AND b.status = 'operating'
      AND COALESCE(
        (SELECT MAX(reviewed_at) FROM review_records 
         WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
        b.created_at
      ) >= ?
  `,
    )
    .get(village, threeYearsAgoStr).cnt;

  const businesses = db
    .prepare(
      `
    SELECT * FROM businesses WHERE village = ? ORDER BY open_date DESC
  `,
    )
    .all(village);

  for (const b of businesses) {
    const approvalDate = db
      .prepare(
        `
      SELECT MAX(reviewed_at) as d FROM review_records 
      WHERE business_id = ? AND stage = 'license_verification' AND result = 'pass'
    `,
      )
      .get(b.id).d;
    const effectiveDate = approvalDate || b.created_at;
    b.is_new_this_year = new Date(effectiveDate).getFullYear() === currentYear;
    b.type_name = TYPE_NAMES[b.type];
    b.credit_level_name = {
      A: "信用优秀",
      B: "信用良好",
      C: "信用一般",
      D: "信用较差",
    }[b.credit_level];
    b.operation_status_name = {
      normal: "正常经营",
      talked: "已约谈",
      rectifying: "整改中",
      suspended: "暂停经营",
    }[b.operation_status];
  }

  res.json({
    village,
    summary: {
      total: basic.total,
      homestays: basic.homestays,
      restaurants: basic.restaurants,
      fishermen: basic.fishermen,
      operating: basic.operating,
      pending: basic.pending,
      avg_capacity: basic.avg_capacity
        ? Number(basic.avg_capacity.toFixed(1))
        : 0,
      avg_credit_score: basic.avg_credit_score
        ? Number(basic.avg_credit_score.toFixed(1))
        : 0,
      rectifying_count: basic.rectifying_count,
      suspended_count: basic.suspended_count,
      new_this_year: newThisYear,
      new_last_3_years: newLast3Years,
      new_ratio:
        basic.total > 0
          ? Number(((newLast3Years / basic.total) * 100).toFixed(1))
          : 0,
    },
    businesses,
  });
});

router.get("/credit-overview", (req, res) => {
  const { village } = req.query;

  let whereSql = "WHERE status = 'operating'";
  const params = [];
  if (village) {
    whereSql += " AND village = ?";
    params.push(village);
  }

  const basic = db
    .prepare(
      `
    SELECT
      COUNT(*) as total_operating,
      AVG(credit_score) as avg_credit_score,
      SUM(CASE WHEN credit_level = 'A' THEN 1 ELSE 0 END) as level_a_count,
      SUM(CASE WHEN credit_level = 'B' THEN 1 ELSE 0 END) as level_b_count,
      SUM(CASE WHEN credit_level = 'C' THEN 1 ELSE 0 END) as level_c_count,
      SUM(CASE WHEN credit_level = 'D' THEN 1 ELSE 0 END) as level_d_count,
      SUM(CASE WHEN operation_status = 'normal' THEN 1 ELSE 0 END) as normal_count,
      SUM(CASE WHEN operation_status = 'talked' THEN 1 ELSE 0 END) as talked_count,
      SUM(CASE WHEN operation_status = 'rectifying' THEN 1 ELSE 0 END) as rectifying_count,
      SUM(CASE WHEN operation_status = 'suspended' THEN 1 ELSE 0 END) as suspended_count
    FROM businesses
    ${whereSql}
  `,
    )
    .get(...params);

  const pendingRectifications = db
    .prepare(
      `
    SELECT COUNT(*) as cnt
    FROM credit_disposal_records
    WHERE status IN ('pending', 'rectifying')
  `,
    )
    .get().cnt;

  const totalInspections = db
    .prepare("SELECT COUNT(*) as cnt FROM credit_inspection_records")
    .get().cnt;

  const totalDeductions = db
    .prepare(
      "SELECT COALESCE(SUM(deduction_points), 0) as total FROM credit_inspection_records",
    )
    .get().total;

  res.json({
    total_operating: basic.total_operating,
    avg_credit_score: basic.avg_credit_score
      ? Number(basic.avg_credit_score.toFixed(1))
      : 0,
    credit_level_breakdown: {
      A: { count: basic.level_a_count, name: "信用优秀" },
      B: { count: basic.level_b_count, name: "信用良好" },
      C: { count: basic.level_c_count, name: "信用一般" },
      D: { count: basic.level_d_count, name: "信用较差" },
    },
    operation_status_breakdown: {
      normal: { count: basic.normal_count, name: "正常经营" },
      talked: { count: basic.talked_count, name: "已约谈" },
      rectifying: { count: basic.rectifying_count, name: "整改中" },
      suspended: { count: basic.suspended_count, name: "暂停经营" },
    },
    pending_rectifications: pendingRectifications,
    total_inspections: totalInspections,
    total_deduction_points: totalDeductions,
  });
});

router.get("/credit-by-village", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT
      village,
      COUNT(*) as total,
      SUM(CASE WHEN status = 'operating' THEN 1 ELSE 0 END) as operating,
      AVG(CASE WHEN status = 'operating' THEN credit_score ELSE NULL END) as avg_credit_score,
      SUM(CASE WHEN operation_status = 'rectifying' THEN 1 ELSE 0 END) as rectifying_count,
      SUM(CASE WHEN operation_status = 'suspended' THEN 1 ELSE 0 END) as suspended_count,
      SUM(CASE WHEN credit_level = 'A' THEN 1 ELSE 0 END) as level_a_count,
      SUM(CASE WHEN credit_level = 'D' THEN 1 ELSE 0 END) as level_d_count
    FROM businesses
    GROUP BY village
    ORDER BY village
  `,
    )
    .all();

  const result = rows.map((r) => ({
    village: r.village,
    total: r.total,
    operating: r.operating,
    avg_credit_score: r.avg_credit_score
      ? Number(r.avg_credit_score.toFixed(1))
      : 0,
    rectifying_count: r.rectifying_count,
    suspended_count: r.suspended_count,
    level_a_count: r.level_a_count,
    level_d_count: r.level_d_count,
  }));

  res.json(result);
});

router.get("/problem-high-risk-items", (req, res) => {
  const { village, type } = req.query;

  let sql = `
    SELECT b.type, b.village
  `;
  const itemFields = [
    { key: "hygiene", name: "卫生状况", score: "hygiene_score", full: 20 },
    {
      key: "fire_safety",
      name: "消防安全",
      score: "fire_safety_score",
      full: 20,
    },
    {
      key: "food_safety",
      name: "食品安全",
      score: "food_safety_score",
      full: 20,
    },
    {
      key: "public_security",
      name: "公共安全",
      score: "public_security_score",
      full: 20,
    },
    {
      key: "environmental",
      name: "环境卫生",
      score: "environmental_score",
      full: 20,
    },
  ];

  for (const item of itemFields) {
    sql += `,
      COUNT(*) as ${item.key}_count,
      AVG(${item.score}) as ${item.key}_avg_score,
      SUM(CASE WHEN ${item.score} < ${item.full} THEN 1 ELSE 0 END) as ${item.key}_defect_count,
      SUM(${item.full} - ${item.score}) as ${item.key}_total_deduction`;
  }

  sql += `
    FROM credit_inspection_records cir
    JOIN businesses b ON b.id = cir.business_id
    WHERE 1=1
  `;
  const params = [];
  if (village) {
    sql += " AND b.village = ?";
    params.push(village);
  }
  if (type) {
    sql += " AND b.type = ?";
    params.push(type);
  }
  sql += " GROUP BY b.type, b.village ORDER BY b.type, b.village";

  const rows = db.prepare(sql).all(...params);

  const typeGrouped = {};
  for (const row of rows) {
    if (!typeGrouped[row.type]) {
      typeGrouped[row.type] = {
        type: row.type,
        type_name: TYPE_NAMES[row.type],
        total_inspections: 0,
        items: {},
      };
      for (const item of itemFields) {
        typeGrouped[row.type].items[item.key] = {
          key: item.key,
          name: item.name,
          full_score: item.full,
          total_inspections: 0,
          avg_score: 0,
          defect_count: 0,
          total_deduction: 0,
        };
      }
    }
    const tg = typeGrouped[row.type];
    tg.total_inspections += row.hygiene_count || 0;
    for (const item of itemFields) {
      const it = tg.items[item.key];
      it.total_inspections += row[`${item.key}_count`] || 0;
      it.avg_score +=
        (row[`${item.key}_avg_score`] || 0) * (row[`${item.key}_count`] || 0);
      it.defect_count += row[`${item.key}_defect_count`] || 0;
      it.total_deduction += row[`${item.key}_total_deduction`] || 0;
    }
  }

  const result = Object.values(typeGrouped).map((tg) => {
    for (const item of Object.values(tg.items)) {
      if (item.total_inspections > 0) {
        item.avg_score = Number(
          (item.avg_score / item.total_inspections).toFixed(2),
        );
        item.defect_rate = Number(
          ((item.defect_count / item.total_inspections) * 100).toFixed(1),
        );
      } else {
        item.avg_score = 0;
        item.defect_rate = 0;
      }
    }
    const sortedItems = Object.values(tg.items).sort(
      (a, b) => b.total_deduction - a.total_deduction,
    );
    return {
      type: tg.type,
      type_name: tg.type_name,
      total_inspections: tg.total_inspections,
      high_risk_items: sortedItems,
    };
  });

  const allItemsSummary = {};
  for (const item of itemFields) {
    allItemsSummary[item.key] = {
      key: item.key,
      name: item.name,
      full_score: item.full,
      total_inspections: 0,
      avg_score: 0,
      defect_count: 0,
      total_deduction: 0,
    };
  }
  for (const tg of result) {
    for (const item of tg.high_risk_items) {
      const s = allItemsSummary[item.key];
      s.total_inspections += item.total_inspections;
      s.avg_score += item.avg_score * item.total_inspections;
      s.defect_count += item.defect_count;
      s.total_deduction += item.total_deduction;
    }
  }
  const overall = Object.values(allItemsSummary)
    .map((s) => {
      if (s.total_inspections > 0) {
        s.avg_score = Number((s.avg_score / s.total_inspections).toFixed(2));
        s.defect_rate = Number(
          ((s.defect_count / s.total_inspections) * 100).toFixed(1),
        );
      } else {
        s.avg_score = 0;
        s.defect_rate = 0;
      }
      return s;
    })
    .sort((a, b) => b.total_deduction - a.total_deduction);

  res.json({
    overall_high_risk: overall,
    by_type: result,
  });
});

router.get("/disposal-statistics", (req, res) => {
  const { village } = req.query;

  let villageJoin = "";
  let villageWhere = "";
  const params = [];
  if (village) {
    villageJoin = " JOIN businesses b ON b.id = cdr.business_id ";
    villageWhere = " WHERE b.village = ? ";
    params.push(village);
  }

  const byLevel = db
    .prepare(
      `
    SELECT disposal_level, COUNT(*) as count
    FROM credit_disposal_records cdr
    ${villageJoin}
    ${villageWhere}
    GROUP BY disposal_level
  `,
    )
    .all(...params);

  const byStatus = db
    .prepare(
      `
    SELECT status, COUNT(*) as count
    FROM credit_disposal_records cdr
    ${villageJoin}
    ${villageWhere}
    GROUP BY status
  `,
    )
    .all(...params);

  const currentMonth = new Date().toISOString().slice(0, 7);
  let monthlySql = `
    SELECT strftime('%Y-%m', disposal_date) as month, disposal_level, COUNT(*) as count
    FROM credit_disposal_records
    WHERE disposal_date >= date('now', '-6 months')
  `;
  const monthlyParams = [];
  if (village) {
    monthlySql = `
      SELECT strftime('%Y-%m', cdr.disposal_date) as month, cdr.disposal_level, COUNT(*) as count
      FROM credit_disposal_records cdr
      JOIN businesses b ON b.id = cdr.business_id
      WHERE b.village = ? AND cdr.disposal_date >= date('now', '-6 months')
    `;
    monthlyParams.push(village);
  }
  monthlySql +=
    " GROUP BY strftime('%Y-%m', disposal_date), disposal_level ORDER BY month";
  const monthly = db.prepare(monthlySql).all(...monthlyParams);

  const levelNames = {
    talk: "约谈提醒",
    rectification: "限期整改",
    suspension: "暂停经营",
  };
  const statusNames = {
    pending: "待处理",
    rectifying: "整改中",
    completed: "已完成",
    failed: "未通过",
  };

  res.json({
    by_level: byLevel.map((r) => ({
      level: r.disposal_level,
      level_name: levelNames[r.disposal_level],
      count: r.count,
    })),
    by_status: byStatus.map((r) => ({
      status: r.status,
      status_name: statusNames[r.status],
      count: r.count,
    })),
    monthly_trend: monthly.map((r) => ({
      month: r.month,
      level: r.disposal_level,
      level_name: levelNames[r.disposal_level],
      count: r.count,
    })),
    current_month: currentMonth,
  });
});

module.exports = router;
