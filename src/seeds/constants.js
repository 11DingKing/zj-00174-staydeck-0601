const VILLAGES = ["东岙村", "西浪村", "南塘村", "北沙村", "中湾村"];

const REVIEWERS = ["李审核", "王督查", "张专员", "陈主任"];

const BUSINESS_TYPES = {
  HOMESTAY: "homestay",
  RESTAURANT: "restaurant",
  FISHERMAN: "fisherman",
};

const REVIEW_STAGES = {
  MATERIAL_ACCEPTANCE: "material_acceptance",
  ON_SITE_CHECK: "on_site_check",
  LICENSE_VERIFICATION: "license_verification",
};

const REVIEW_RESULTS = {
  PASS: "pass",
  REJECT: "reject",
};

const BUSINESS_STATUSES = {
  PENDING: "pending",
  OPERATING: "operating",
  REJECTED: "rejected",
};

module.exports = {
  VILLAGES,
  REVIEWERS,
  BUSINESS_TYPES,
  REVIEW_STAGES,
  REVIEW_RESULTS,
  BUSINESS_STATUSES,
};
