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
  const threeYearsAgo = currentYear - 3;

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
    SELECT COUNT(*) as cnt FROM businesses 
    WHERE strftime('%Y', open_date) >= ?
  `,
    )
    .get(String(threeYearsAgo + 1)).cnt;

  const newThisYear = db
    .prepare(
      `
    SELECT COUNT(*) as cnt FROM businesses 
    WHERE strftime('%Y', open_date) = ?
  `,
    )
    .get(String(currentYear)).cnt;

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
      FROM businesses 
      WHERE strftime('%Y', open_date) = ?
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
      AVG(capacity) as avg_capacity
    FROM businesses 
    WHERE village = ?
  `,
    )
    .get(village);

  const currentYear = new Date().getFullYear();
  const newThisYear = db
    .prepare(
      `
    SELECT COUNT(*) as cnt FROM businesses 
    WHERE village = ? AND strftime('%Y', open_date) = ?
  `,
    )
    .get(village, String(currentYear)).cnt;

  const newLast3Years = db
    .prepare(
      `
    SELECT COUNT(*) as cnt FROM businesses 
    WHERE village = ? AND strftime('%Y', open_date) >= ?
  `,
    )
    .get(village, String(currentYear - 2)).cnt;

  const businesses = db
    .prepare(
      `
    SELECT * FROM businesses WHERE village = ? ORDER BY open_date DESC
  `,
    )
    .all(village);

  for (const b of businesses) {
    b.is_new_this_year = new Date(b.open_date).getFullYear() === currentYear;
    b.type_name = TYPE_NAMES[b.type];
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

module.exports = router;
