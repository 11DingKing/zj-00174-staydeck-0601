const express = require("express");
const { db } = require("./db");
const { STAGE_KEYS } = require("./reviewStateMachine");

const router = express.Router();

const VALID_TYPES = ["homestay", "restaurant", "fisherman"];

function getApprovalDate(businessId) {
  return db
    .prepare(
      `
      SELECT MAX(reviewed_at) as d FROM review_records 
      WHERE business_id = ? AND stage = 'license_verification' AND result = 'pass'
    `,
    )
    .get(businessId).d;
}

function getBusinessWithDetails(id) {
  const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
  if (!business) return null;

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

  business.review_records = db
    .prepare(
      "SELECT * FROM review_records WHERE business_id = ? ORDER BY reviewed_at",
    )
    .all(id);

  return business;
}

function enrichBusinessListItem(b) {
  if (b.type === "homestay") {
    b.homestay_detail = db
      .prepare("SELECT * FROM homestay_details WHERE business_id = ?")
      .get(b.id);
    b.rooms = db.prepare("SELECT * FROM rooms WHERE business_id = ?").all(b.id);
  } else if (b.type === "restaurant") {
    b.restaurant_detail = db
      .prepare("SELECT * FROM restaurant_details WHERE business_id = ?")
      .get(b.id);
  }
  const approvalDate = getApprovalDate(b.id);
  const effectiveDate = approvalDate || b.created_at;
  b.is_new_this_year =
    new Date(effectiveDate).getFullYear() === new Date().getFullYear();
}

function validateCreateInput(body) {
  const {
    name,
    type,
    village,
    capacity,
    owner,
    open_date,
    homestay_detail,
    restaurant_detail,
  } = body;

  if (!name || !type || !village || !capacity || !owner || !open_date) {
    return { valid: false, error: "缺少必填字段" };
  }

  if (!VALID_TYPES.includes(type)) {
    return { valid: false, error: "业态类型不正确" };
  }

  if (
    type === "homestay" &&
    (!homestay_detail || !homestay_detail.approved_beds)
  ) {
    return { valid: false, error: "民宿需提供核定接待床位数" };
  }

  if (
    type === "restaurant" &&
    (!restaurant_detail ||
      !restaurant_detail.kitchen_area ||
      !restaurant_detail.hygiene_rating)
  ) {
    return { valid: false, error: "餐饮需提供后厨面积和卫生评级" };
  }

  return { valid: true };
}

function createBusinessInDb(data) {
  const {
    name,
    type,
    village,
    capacity,
    owner,
    open_date,
    homestay_detail,
    rooms,
    restaurant_detail,
  } = data;

  const insertBusiness = db.prepare(`
    INSERT INTO businesses (name, type, village, capacity, owner, open_date, status, current_stage)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', 'material_acceptance')
  `);

  const tx = db.transaction(() => {
    const result = insertBusiness.run(
      name,
      type,
      village,
      capacity,
      owner,
      open_date,
    );
    const id = result.lastInsertRowid;

    if (type === "homestay") {
      db.prepare(
        "INSERT INTO homestay_details (business_id, approved_beds) VALUES (?, ?)",
      ).run(id, homestay_detail.approved_beds);

      if (rooms && rooms.length > 0) {
        const insertRoom = db.prepare(
          "INSERT INTO rooms (business_id, room_no, room_type, bed_count) VALUES (?, ?, ?, ?)",
        );
        for (const room of rooms) {
          insertRoom.run(id, room.room_no, room.room_type, room.bed_count);
        }
      }
    } else if (type === "restaurant") {
      db.prepare(
        "INSERT INTO restaurant_details (business_id, kitchen_area, hygiene_rating) VALUES (?, ?, ?)",
      ).run(
        id,
        restaurant_detail.kitchen_area,
        restaurant_detail.hygiene_rating,
      );
    }

    return id;
  });

  return tx();
}

function updateBusinessInDb(id, existing, data) {
  const {
    name,
    type,
    village,
    capacity,
    owner,
    open_date,
    homestay_detail,
    rooms,
    restaurant_detail,
  } = data;

  const tx = db.transaction(() => {
    if (name || type || village || capacity || owner || open_date) {
      const fields = [];
      const params = [];
      if (name !== undefined) {
        fields.push("name = ?");
        params.push(name);
      }
      if (type !== undefined) {
        fields.push("type = ?");
        params.push(type);
      }
      if (village !== undefined) {
        fields.push("village = ?");
        params.push(village);
      }
      if (capacity !== undefined) {
        fields.push("capacity = ?");
        params.push(capacity);
      }
      if (owner !== undefined) {
        fields.push("owner = ?");
        params.push(owner);
      }
      if (open_date !== undefined) {
        fields.push("open_date = ?");
        params.push(open_date);
      }
      params.push(id);
      db.prepare(`UPDATE businesses SET ${fields.join(", ")} WHERE id = ?`).run(
        ...params,
      );
    }

    if (existing.type === "homestay" && homestay_detail) {
      db.prepare(
        "UPDATE homestay_details SET approved_beds = ? WHERE business_id = ?",
      ).run(homestay_detail.approved_beds, id);

      if (rooms) {
        db.prepare("DELETE FROM rooms WHERE business_id = ?").run(id);
        const insertRoom = db.prepare(
          "INSERT INTO rooms (business_id, room_no, room_type, bed_count) VALUES (?, ?, ?, ?)",
        );
        for (const room of rooms) {
          insertRoom.run(id, room.room_no, room.room_type, room.bed_count);
        }
      }
    }

    if (existing.type === "restaurant" && restaurant_detail) {
      db.prepare(
        "UPDATE restaurant_details SET kitchen_area = ?, hygiene_rating = ? WHERE business_id = ?",
      ).run(
        restaurant_detail.kitchen_area,
        restaurant_detail.hygiene_rating,
        id,
      );
    }
  });

  tx();
}

router.get("/", (req, res) => {
  const { village, type, status, year, page = 1, per_page = 20 } = req.query;

  let sql = "SELECT b.* FROM businesses b WHERE 1=1";
  const params = [];

  if (village) {
    sql += " AND village = ?";
    params.push(village);
  }
  if (type) {
    sql += " AND type = ?";
    params.push(type);
  }
  if (status) {
    sql += " AND status = ?";
    params.push(status);
  }
  if (year) {
    sql += ` AND strftime('%Y', COALESCE(
      (SELECT MAX(reviewed_at) FROM review_records 
       WHERE business_id = b.id AND stage = 'license_verification' AND result = 'pass'),
      b.created_at
    )) = ?`;
    params.push(String(year));
  }

  const total = db
    .prepare(sql.replace("SELECT b.*", "SELECT COUNT(*) as cnt"))
    .get(...params).cnt;

  sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  params.push(Number(per_page), (Number(page) - 1) * Number(per_page));

  const businesses = db.prepare(sql).all(...params);

  for (const b of businesses) {
    enrichBusinessListItem(b);
  }

  res.json({
    data: businesses,
    pagination: {
      page: Number(page),
      per_page: Number(per_page),
      total,
      total_pages: Math.ceil(total / Number(per_page)),
    },
  });
});

router.get("/:id", (req, res) => {
  const business = getBusinessWithDetails(Number(req.params.id));
  if (!business) {
    return res.status(404).json({ error: "经营户不存在" });
  }
  const approvalDate = getApprovalDate(business.id);
  const effectiveDate = approvalDate || business.created_at;
  business.is_new_this_year =
    new Date(effectiveDate).getFullYear() === new Date().getFullYear();
  res.json(business);
});

router.post("/", (req, res) => {
  const validation = validateCreateInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    const id = createBusinessInDb(req.body);
    const business = getBusinessWithDetails(id);
    res.status(201).json(business);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/:id", (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM businesses WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "经营户不存在" });
  }

  try {
    updateBusinessInDb(id, existing, req.body);
    const business = getBusinessWithDetails(id);
    res.json(business);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM businesses WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "经营户不存在" });
  }
  res.json({ message: "删除成功" });
});

router.get("/:id/review-records", (req, res) => {
  const id = Number(req.params.id);
  const records = db
    .prepare(
      `
    SELECT * FROM review_records 
    WHERE business_id = ? 
    ORDER BY reviewed_at DESC
  `,
    )
    .all(id);
  res.json(records);
});

module.exports = router;
