const {
  BUSINESS_TYPES,
  BUSINESS_STATUSES,
  REVIEW_STAGES,
  REVIEW_RESULTS,
} = require("./constants");

const fishermen = [
  {
    business: {
      name: "东海渔家乐",
      type: BUSINESS_TYPES.FISHERMAN,
      village: "东岙村",
      capacity: 30,
      owner: "孔令海",
      open_date: "2026-01-15",
      status: BUSINESS_STATUSES.PENDING,
      current_stage: REVIEW_STAGES.MATERIAL_ACCEPTANCE,
    },
    reviews: [],
    occupancies: [],
  },
  {
    business: {
      name: "出海捕鱼体验中心",
      type: BUSINESS_TYPES.FISHERMAN,
      village: "西浪村",
      capacity: 25,
      owner: "曹振江",
      open_date: "2025-12-05",
      status: BUSINESS_STATUSES.PENDING,
      current_stage: REVIEW_STAGES.ON_SITE_CHECK,
    },
    reviews: [
      {
        stage: REVIEW_STAGES.MATERIAL_ACCEPTANCE,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "张专员",
      },
    ],
    occupancies: [],
  },
  {
    business: {
      name: "渔家傲渔家乐",
      type: BUSINESS_TYPES.FISHERMAN,
      village: "南塘村",
      capacity: 40,
      owner: "严建华",
      open_date: "2025-08-20",
      status: BUSINESS_STATUSES.PENDING,
      current_stage: REVIEW_STAGES.LICENSE_VERIFICATION,
    },
    reviews: [
      {
        stage: REVIEW_STAGES.MATERIAL_ACCEPTANCE,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "李审核",
      },
      {
        stage: REVIEW_STAGES.ON_SITE_CHECK,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "王督查",
      },
    ],
    occupancies: [],
  },
  {
    business: {
      name: "老王出海捕鱼",
      type: BUSINESS_TYPES.FISHERMAN,
      village: "北沙村",
      capacity: 20,
      owner: "王金宝",
      open_date: "2026-02-10",
      status: BUSINESS_STATUSES.REJECTED,
      current_stage: null,
    },
    reviews: [
      {
        stage: REVIEW_STAGES.MATERIAL_ACCEPTANCE,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "张专员",
      },
      {
        stage: REVIEW_STAGES.ON_SITE_CHECK,
        result: REVIEW_RESULTS.REJECT,
        reason: "渔船证件不齐全，缺少捕捞许可证和安全设备",
        reviewer: "王督查",
      },
    ],
    occupancies: [],
  },
  {
    business: {
      name: "海之子渔家乐",
      type: BUSINESS_TYPES.FISHERMAN,
      village: "北沙村",
      capacity: 35,
      owner: "姜伟",
      open_date: "2024-05-10",
      status: BUSINESS_STATUSES.OPERATING,
      current_stage: null,
    },
    reviews: [
      {
        stage: REVIEW_STAGES.MATERIAL_ACCEPTANCE,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "李审核",
      },
      {
        stage: REVIEW_STAGES.ON_SITE_CHECK,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "王督查",
      },
      {
        stage: REVIEW_STAGES.LICENSE_VERIFICATION,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "陈主任",
      },
    ],
    occupancies: [],
  },
  {
    business: {
      name: "归园田居渔家乐",
      type: BUSINESS_TYPES.FISHERMAN,
      village: "中湾村",
      capacity: 28,
      owner: "范晓东",
      open_date: "2023-09-05",
      status: BUSINESS_STATUSES.OPERATING,
      current_stage: null,
    },
    reviews: [
      {
        stage: REVIEW_STAGES.MATERIAL_ACCEPTANCE,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "李审核",
      },
      {
        stage: REVIEW_STAGES.ON_SITE_CHECK,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "王督查",
      },
      {
        stage: REVIEW_STAGES.LICENSE_VERIFICATION,
        result: REVIEW_RESULTS.PASS,
        reason: null,
        reviewer: "陈主任",
      },
    ],
    occupancies: [],
  },
];

module.exports = { fishermen };
