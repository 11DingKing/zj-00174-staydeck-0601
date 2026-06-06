const { db, initDatabase } = require("./db");

function seed() {
  initDatabase();

  const countStmt = db.prepare("SELECT COUNT(*) as cnt FROM businesses");
  const { cnt } = countStmt.get();
  if (cnt > 0) {
    console.log("数据库已有数据，跳过种子数据初始化");
    return;
  }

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

  const transaction = db.transaction(() => {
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
    }
  });

  transaction();
  console.log(`成功插入 ${seedData.length} 条示例经营户数据`);
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
