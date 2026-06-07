const { db, initDatabase } = require("./db");

function seed() {
  initDatabase();

  const countStmt = db.prepare("SELECT COUNT(*) as cnt FROM businesses");
  const { cnt } = countStmt.get();

  const insertBusiness = db.prepare(`
    INSERT INTO businesses (name, type, village, capacity, owner, open_date, status, current_stage)
    VALUES (@name, @type, @village, @capacity, @owner, @open_date, @status, @current_stage)
  `);

  const insertHomestayDetail = db.prepare(`
    INSERT INTO homestay_details (business_id, approved_beds)
    VALUES (?, ?)
  `);

  const insertRoom = db.prepare(`
    INSERT INTO rooms (business_id, room_no, room_type, bed_count)
    VALUES (?, ?, ?, ?)
  `);

  const insertRestaurantDetail = db.prepare(`
    INSERT INTO restaurant_details (business_id, kitchen_area, hygiene_rating)
    VALUES (?, ?, ?)
  `);

  const insertReviewRecord = db.prepare(`
    INSERT INTO review_records (business_id, stage, result, reason, reviewer)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertOccupancy = db.prepare(`
    INSERT INTO occupancy_records (business_id, check_date, occupied_beds)
    VALUES (?, ?, ?)
  `);

  const insertCreditInspection = db.prepare(`
    INSERT INTO credit_inspection_records
    (business_id, inspector, inspection_date, hygiene_score, fire_safety_score,
     food_safety_score, public_security_score, environmental_score, total_score,
     deduction_points, problems, rectification_requirements)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertCreditDisposal = db.prepare(`
    INSERT INTO credit_disposal_records
    (business_id, disposal_level, current_credit_score, disposal_reason,
     disposer, disposal_date, deadline, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertCreditRectification = db.prepare(`
    INSERT INTO credit_rectification_records
    (disposal_id, business_id, rectification_content, rectifier, rectification_date,
     recheck_inspector, recheck_date, recheck_result, recheck_comment, restored_points)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const updateBusinessCredit = db.prepare(`
    UPDATE businesses SET credit_score = ?, credit_level = ?, operation_status = ? WHERE id = ?
  `);

  const villages = ["东岙村", "西浪村", "南塘村", "北沙村", "中湾村"];
  const reviewers = ["李审核", "王督查", "张专员", "陈主任"];

  const seedData = [
    {
      business: {
        name: "观潮居精品民宿",
        type: "homestay",
        village: "东岙村",
        capacity: 8,
        owner: "王建国",
        open_date: "2026-03-15",
        status: "pending",
        current_stage: "material_acceptance",
      },
      homestay: { approved_beds: 16 },
      rooms: [
        { room_no: "101", room_type: "海景大床房", bed_count: 2 },
        { room_no: "102", room_type: "海景大床房", bed_count: 2 },
        { room_no: "201", room_type: "豪华套房", bed_count: 4 },
        { room_no: "202", room_type: "家庭房", bed_count: 4 },
        { room_no: "301", room_type: "海景标间", bed_count: 2 },
        { room_no: "302", room_type: "海景标间", bed_count: 2 },
      ],
      reviews: [],
      occupancies: [],
    },
    {
      business: {
        name: "听海小筑民宿",
        type: "homestay",
        village: "东岙村",
        capacity: 6,
        owner: "李秀兰",
        open_date: "2026-01-20",
        status: "pending",
        current_stage: "on_site_check",
      },
      homestay: { approved_beds: 12 },
      rooms: [
        { room_no: "101", room_type: "标准间", bed_count: 2 },
        { room_no: "102", room_type: "标准间", bed_count: 2 },
        { room_no: "201", room_type: "大床房", bed_count: 2 },
        { room_no: "202", room_type: "大床房", bed_count: 2 },
        { room_no: "301", room_type: "家庭房", bed_count: 2 },
        { room_no: "302", room_type: "家庭房", bed_count: 2 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "渔舟唱晚渔家民宿",
        type: "homestay",
        village: "西浪村",
        capacity: 10,
        owner: "张大海",
        open_date: "2025-11-10",
        status: "pending",
        current_stage: "license_verification",
      },
      homestay: { approved_beds: 20 },
      rooms: [
        { room_no: "101", room_type: "海景房", bed_count: 2 },
        { room_no: "102", room_type: "海景房", bed_count: 2 },
        { room_no: "103", room_type: "海景房", bed_count: 2 },
        { room_no: "201", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "202", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "203", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "301", room_type: "家庭套房", bed_count: 4 },
        { room_no: "302", room_type: "家庭套房", bed_count: 4 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "望海轩民宿",
        type: "homestay",
        village: "西浪村",
        capacity: 5,
        owner: "刘芳",
        open_date: "2026-05-01",
        status: "rejected",
        current_stage: null,
      },
      homestay: { approved_beds: 10 },
      rooms: [
        { room_no: "101", room_type: "大床房", bed_count: 2 },
        { room_no: "102", room_type: "大床房", bed_count: 2 },
        { room_no: "201", room_type: "标间", bed_count: 2 },
        { room_no: "202", room_type: "标间", bed_count: 2 },
        { room_no: "203", room_type: "家庭房", bed_count: 2 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
        {
          stage: "on_site_check",
          result: "reject",
          reason: "消防设施不达标，缺少应急照明和疏散指示标志",
          reviewer: "张专员",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "碧海蓝天度假民宿",
        type: "homestay",
        village: "南塘村",
        capacity: 12,
        owner: "陈志明",
        open_date: "2024-06-18",
        status: "operating",
        current_stage: null,
      },
      homestay: { approved_beds: 24 },
      rooms: [
        { room_no: "101", room_type: "海景大床房", bed_count: 2 },
        { room_no: "102", room_type: "海景大床房", bed_count: 2 },
        { room_no: "103", room_type: "海景标间", bed_count: 2 },
        { room_no: "104", room_type: "海景标间", bed_count: 2 },
        { room_no: "201", room_type: "豪华套房", bed_count: 4 },
        { room_no: "202", room_type: "豪华套房", bed_count: 4 },
        { room_no: "203", room_type: "家庭房", bed_count: 4 },
        { room_no: "301", room_type: "总统套房", bed_count: 4 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [
        { check_date: "2026-06-01", occupied_beds: 22 },
        { check_date: "2026-06-02", occupied_beds: 23 },
        { check_date: "2026-06-03", occupied_beds: 21 },
        { check_date: "2026-06-04", occupied_beds: 24 },
        { check_date: "2026-06-05", occupied_beds: 22 },
      ],
    },
    {
      business: {
        name: "海景壹号民宿",
        type: "homestay",
        village: "南塘村",
        capacity: 15,
        owner: "周丽华",
        open_date: "2023-08-22",
        status: "operating",
        current_stage: null,
      },
      homestay: { approved_beds: 30 },
      rooms: [
        { room_no: "101", room_type: "海景房", bed_count: 2 },
        { room_no: "102", room_type: "海景房", bed_count: 2 },
        { room_no: "103", room_type: "海景房", bed_count: 2 },
        { room_no: "104", room_type: "海景房", bed_count: 2 },
        { room_no: "105", room_type: "海景房", bed_count: 2 },
        { room_no: "201", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "202", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "203", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "204", room_type: "豪华大床房", bed_count: 2 },
        { room_no: "205", room_type: "豪华大床房", bed_count: 2 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [
        { check_date: "2026-06-01", occupied_beds: 28 },
        { check_date: "2026-06-02", occupied_beds: 30 },
        { check_date: "2026-06-03", occupied_beds: 29 },
        { check_date: "2026-06-04", occupied_beds: 30 },
        { check_date: "2026-06-05", occupied_beds: 27 },
      ],
    },
    {
      business: {
        name: "浪涛沙民宿",
        type: "homestay",
        village: "北沙村",
        capacity: 7,
        owner: "吴强",
        open_date: "2024-03-12",
        status: "operating",
        current_stage: null,
      },
      homestay: { approved_beds: 14 },
      rooms: [
        { room_no: "101", room_type: "大床房", bed_count: 2 },
        { room_no: "102", room_type: "大床房", bed_count: 2 },
        { room_no: "201", room_type: "标间", bed_count: 2 },
        { room_no: "202", room_type: "标间", bed_count: 2 },
        { room_no: "203", room_type: "家庭房", bed_count: 2 },
        { room_no: "301", room_type: "套房", bed_count: 2 },
        { room_no: "302", room_type: "套房", bed_count: 2 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [
        { check_date: "2026-06-01", occupied_beds: 10 },
        { check_date: "2026-06-02", occupied_beds: 12 },
        { check_date: "2026-06-03", occupied_beds: 11 },
      ],
    },
    {
      business: {
        name: "中湾渔家民宿",
        type: "homestay",
        village: "中湾村",
        capacity: 9,
        owner: "孙玉梅",
        open_date: "2023-05-08",
        status: "operating",
        current_stage: null,
      },
      homestay: { approved_beds: 18 },
      rooms: [
        { room_no: "101", room_type: "海景房", bed_count: 2 },
        { room_no: "102", room_type: "海景房", bed_count: 2 },
        { room_no: "103", room_type: "海景房", bed_count: 2 },
        { room_no: "201", room_type: "大床房", bed_count: 2 },
        { room_no: "202", room_type: "大床房", bed_count: 2 },
        { room_no: "203", room_type: "大床房", bed_count: 2 },
        { room_no: "301", room_type: "家庭套房", bed_count: 4 },
        { room_no: "302", room_type: "家庭套房", bed_count: 4 },
      ],
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [
        { check_date: "2026-06-01", occupied_beds: 14 },
        { check_date: "2026-06-02", occupied_beds: 16 },
        { check_date: "2026-06-03", occupied_beds: 17 },
      ],
    },
    {
      business: {
        name: "潮味轩海鲜餐厅",
        type: "restaurant",
        village: "东岙村",
        capacity: 60,
        owner: "赵德财",
        open_date: "2026-04-10",
        status: "pending",
        current_stage: "material_acceptance",
      },
      restaurant: { kitchen_area: 45, hygiene_rating: "B" },
      reviews: [],
      occupancies: [],
    },
    {
      business: {
        name: "老渔民特色菜",
        type: "restaurant",
        village: "东岙村",
        capacity: 40,
        owner: "钱满仓",
        open_date: "2026-02-28",
        status: "pending",
        current_stage: "on_site_check",
      },
      restaurant: { kitchen_area: 35, hygiene_rating: "B" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "海鲜第一家",
        type: "restaurant",
        village: "西浪村",
        capacity: 80,
        owner: "郑海涛",
        open_date: "2025-09-15",
        status: "pending",
        current_stage: "license_verification",
      },
      restaurant: { kitchen_area: 60, hygiene_rating: "A" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "渔家小厨",
        type: "restaurant",
        village: "西浪村",
        capacity: 35,
        owner: "冯桂香",
        open_date: "2026-03-25",
        status: "rejected",
        current_stage: null,
      },
      restaurant: { kitchen_area: 25, hygiene_rating: "C" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
        {
          stage: "on_site_check",
          result: "reject",
          reason: "后厨面积不足，卫生条件差，油烟排放不达标",
          reviewer: "王督查",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "望海楼大酒店",
        type: "restaurant",
        village: "南塘村",
        capacity: 120,
        owner: "许天赐",
        open_date: "2024-07-20",
        status: "operating",
        current_stage: null,
      },
      restaurant: { kitchen_area: 80, hygiene_rating: "A" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "海味人家",
        type: "restaurant",
        village: "南塘村",
        capacity: 50,
        owner: "何丽华",
        open_date: "2023-10-12",
        status: "operating",
        current_stage: null,
      },
      restaurant: { kitchen_area: 40, hygiene_rating: "B" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "滨海大排档",
        type: "restaurant",
        village: "北沙村",
        capacity: 70,
        owner: "吕大强",
        open_date: "2024-04-30",
        status: "operating",
        current_stage: null,
      },
      restaurant: { kitchen_area: 50, hygiene_rating: "B" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [],
    },

    {
      business: {
        name: "中湾海鲜馆",
        type: "restaurant",
        village: "中湾村",
        capacity: 45,
        owner: "施晓燕",
        open_date: "2023-06-18",
        status: "operating",
        current_stage: null,
      },
      restaurant: { kitchen_area: 38, hygiene_rating: "A" },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "东海渔家乐",
        type: "fisherman",
        village: "东岙村",
        capacity: 30,
        owner: "孔令海",
        open_date: "2026-01-15",
        status: "pending",
        current_stage: "material_acceptance",
      },
      reviews: [],
      occupancies: [],
    },
    {
      business: {
        name: "出海捕鱼体验中心",
        type: "fisherman",
        village: "西浪村",
        capacity: 25,
        owner: "曹振江",
        open_date: "2025-12-05",
        status: "pending",
        current_stage: "on_site_check",
      },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "渔家傲渔家乐",
        type: "fisherman",
        village: "南塘村",
        capacity: 40,
        owner: "严建华",
        open_date: "2025-08-20",
        status: "pending",
        current_stage: "license_verification",
      },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "老王出海捕鱼",
        type: "fisherman",
        village: "北沙村",
        capacity: 20,
        owner: "王金宝",
        open_date: "2026-02-10",
        status: "rejected",
        current_stage: null,
      },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "张专员",
        },
        {
          stage: "on_site_check",
          result: "reject",
          reason: "渔船证件不齐全，缺少捕捞许可证和安全设备",
          reviewer: "王督查",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "海之子渔家乐",
        type: "fisherman",
        village: "北沙村",
        capacity: 35,
        owner: "姜伟",
        open_date: "2024-05-10",
        status: "operating",
        current_stage: null,
      },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [],
    },
    {
      business: {
        name: "归园田居渔家乐",
        type: "fisherman",
        village: "中湾村",
        capacity: 28,
        owner: "范晓东",
        open_date: "2023-09-05",
        status: "operating",
        current_stage: null,
      },
      reviews: [
        {
          stage: "material_acceptance",
          result: "pass",
          reason: null,
          reviewer: "李审核",
        },
        {
          stage: "on_site_check",
          result: "pass",
          reason: null,
          reviewer: "王督查",
        },
        {
          stage: "license_verification",
          result: "pass",
          reason: null,
          reviewer: "陈主任",
        },
      ],
      occupancies: [],
    },
  ];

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

  const transaction = db.transaction(() => {
    const operatingIds = [];

    for (const item of seedData) {
      const result = insertBusiness.run(item.business);
      const businessId = result.lastInsertRowid;

      if (item.homestay) {
        insertHomestayDetail.run(businessId, item.homestay.approved_beds);
        if (item.rooms) {
          for (const room of item.rooms) {
            insertRoom.run(
              businessId,
              room.room_no,
              room.room_type,
              room.bed_count,
            );
          }
        }
      }

      if (item.restaurant) {
        insertRestaurantDetail.run(
          businessId,
          item.restaurant.kitchen_area,
          item.restaurant.hygiene_rating,
        );
      }

      if (item.reviews) {
        for (const review of item.reviews) {
          insertReviewRecord.run(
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
          insertOccupancy.run(businessId, occ.check_date, occ.occupied_beds);
        }
      }

      if (item.business.status === "operating") {
        operatingIds.push({
          id: businessId,
          type: item.business.type,
          name: item.business.name,
        });
      }
    }

    const creditScenarios = [
      {
        targetName: "碧海蓝天度假民宿",
        scenario: "excellent",
        inspections: [
          {
            date: "2026-04-10",
            scores: [19, 20, 20, 20, 19],
            problems: null,
            reqs: null,
          },
          {
            date: "2026-05-15",
            scores: [20, 20, 20, 19, 20],
            problems: null,
            reqs: null,
          },
        ],
        finalScore: 96,
        finalStatus: "normal",
      },
      {
        targetName: "海景壹号民宿",
        scenario: "good",
        inspections: [
          {
            date: "2026-04-05",
            scores: [18, 19, 20, 20, 19],
            problems: "客房走廊角落有少量积尘",
            reqs: "加强日常清洁，每日检查走廊卫生",
          },
          {
            date: "2026-05-20",
            scores: [19, 19, 20, 20, 19],
            problems: null,
            reqs: null,
          },
        ],
        finalScore: 92,
        finalStatus: "normal",
      },
      {
        targetName: "望海楼大酒店",
        scenario: "talk",
        inspections: [
          {
            date: "2026-04-08",
            scores: [17, 18, 18, 19, 18],
            problems: "冷柜内生熟食品混放，后厨地面有油污",
            reqs: "生熟食品分区存放，每日清洁后厨地面油污",
          },
          {
            date: "2026-05-12",
            scores: [18, 17, 16, 19, 18],
            problems: "消毒柜未正常使用，餐具摆放不规范",
            reqs: "确保消毒柜正常运行，餐具规范存放",
          },
        ],
        finalScore: 83,
        finalStatus: "talked",
      },
      {
        targetName: "浪涛沙民宿",
        scenario: "rectifying",
        inspections: [
          {
            date: "2026-03-20",
            scores: [15, 14, 18, 17, 16],
            problems: "消防通道有杂物堆积，灭火器有2具过期",
            reqs: "立即清理消防通道，更换过期灭火器",
          },
          {
            date: "2026-05-05",
            scores: [16, 12, 17, 16, 15],
            problems: "应急照明不亮，疏散指示标志缺失，客房卫生较差",
            reqs: "3日内修复应急照明并增设疏散标志，全面打扫客房卫生",
          },
        ],
        disposal: {
          level: "rectification",
          reason:
            "连续两次检查发现消防安全隐患，且客房卫生不达标，信用分降至70分",
          date: "2026-05-05",
          deadline: "2026-05-20",
          status: "rectifying",
        },
        rectification: {
          content:
            "已清理消防通道杂物，更换4具干粉灭火器，修复应急照明3处，增设疏散指示标志5块，组织员工进行客房卫生大扫除并建立卫生检查制度",
          rectifier: "吴强",
          date: "2026-05-15",
          hasRecheck: false,
        },
        finalScore: 70,
        finalStatus: "rectifying",
      },
      {
        targetName: "海味人家",
        scenario: "completed_rectification",
        inspections: [
          {
            date: "2026-03-10",
            scores: [14, 15, 12, 17, 16],
            problems: "后厨冰箱内生熟混放，从业人员未戴工作帽，消毒柜记录不全",
            reqs: "严格执行生熟分开制度，从业人员上岗必须佩戴工作帽，完善消毒记录",
          },
        ],
        disposal: {
          level: "rectification",
          reason: "食品安全问题突出，多项不达标，信用分降至74分",
          date: "2026-03-10",
          deadline: "2026-03-25",
          status: "completed",
        },
        rectification: {
          content:
            "已对冰箱进行分区管理，生熟食品分层存放；为所有从业人员配备工作帽并严格执行；建立消毒登记台账，安排专人负责每日消毒记录",
          rectifier: "何丽华",
          date: "2026-03-20",
          hasRecheck: true,
          recheckResult: "pass",
          recheckComment: "整改措施落实到位，食品安全状况明显改善",
          restoredPoints: 10,
          recheckDate: "2026-03-22",
        },
        finalScore: 84,
        finalStatus: "normal",
      },
      {
        targetName: "滨海大排档",
        scenario: "suspended",
        inspections: [
          {
            date: "2026-04-12",
            scores: [12, 10, 8, 15, 13],
            problems:
              "消防器材严重缺失，后厨卫生脏乱差，食用油来源不明，从业人员无健康证",
            reqs: "立即停业整改，配齐消防设施，彻底清洁后厨，提供食用油采购凭证，所有从业人员办理健康证",
          },
        ],
        disposal: {
          level: "suspension",
          reason:
            "消防安全、食品安全存在重大隐患，信用分降至58分，责令暂停经营",
          date: "2026-04-12",
          deadline: null,
          status: "pending",
        },
        finalScore: 58,
        finalStatus: "suspended",
      },
      {
        targetName: "中湾海鲜馆",
        scenario: "good",
        inspections: [
          {
            date: "2026-04-18",
            scores: [20, 19, 20, 19, 19],
            problems: null,
            reqs: null,
          },
        ],
        finalScore: 95,
        finalStatus: "normal",
      },
      {
        targetName: "海之子渔家乐",
        scenario: "talk",
        inspections: [
          {
            date: "2026-05-08",
            scores: [17, 18, 17, 16, 17],
            problems: "渔船救生设备摆放不规范，登船安全提示不清晰",
            reqs: "整理救生设备存放区域，在登船处设置醒目安全提示",
          },
        ],
        finalScore: 85,
        finalStatus: "talked",
      },
      {
        targetName: "归园田居渔家乐",
        scenario: "excellent",
        inspections: [
          {
            date: "2026-05-10",
            scores: [20, 20, 20, 20, 19],
            problems: null,
            reqs: null,
          },
        ],
        finalScore: 98,
        finalStatus: "normal",
      },
      {
        targetName: "中湾渔家民宿",
        scenario: "good",
        inspections: [
          {
            date: "2026-04-25",
            scores: [19, 18, 19, 19, 18],
            problems: "部分客房窗户限位器损坏",
            reqs: "及时修复客房窗户限位器",
          },
        ],
        finalScore: 90,
        finalStatus: "normal",
      },
    ];

    for (const scenario of creditScenarios) {
      const target = operatingIds.find((o) => o.name === scenario.targetName);
      if (!target) continue;

      for (let i = 0; i < scenario.inspections.length; i++) {
        const ins = scenario.inspections[i];
        const total = ins.scores.reduce((a, b) => a + b, 0);
        const deduction = 100 - total;
        insertCreditInspection.run(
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
        const dispResult = insertCreditDisposal.run(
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
          insertCreditRectification.run(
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

      updateBusinessCredit.run(
        scenario.finalScore,
        getCreditLevel(scenario.finalScore),
        scenario.finalStatus,
        target.id,
      );
    }
  });

  if (cnt === 0) {
    transaction();
    console.log(
      `成功插入 ${seedData.length} 条示例经营户数据及信用监管示例数据`,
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

if (require.main === module) {
  seed();
}

module.exports = { seed };
