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
      reason: "连续两次检查发现消防安全隐患，且客房卫生不达标，信用分降至70分",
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
      reason: "消防安全、食品安全存在重大隐患，信用分降至58分，责令暂停经营",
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

module.exports = { creditScenarios };
