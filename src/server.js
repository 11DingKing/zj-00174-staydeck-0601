const express = require("express");
const cors = require("cors");
const { initDatabase } = require("./db");
const { seed } = require("./seed");

const businessesRouter = require("./businesses");
const reviewRouter = require("./review");
const statisticsRouter = require("./statistics");
const alertsRouter = require("./alerts");
const creditRouter = require("./credit");

const app = express();
const PORT = process.env.PORT || 3005;

app.use(cors());
app.use(express.json());

initDatabase();
seed();

app.get("/", (req, res) => {
  res.json({
    name: "海岛民宿餐饮经营户备案管理系统",
    version: "2.0.0",
    description: "经营户开办备案 + 经营信用监管一体化管理系统",
    endpoints: {
      businesses: "/api/businesses",
      review: "/api/review",
      statistics: "/api/statistics",
      alerts: "/api/alerts",
      credit: "/api/credit",
    },
  });
});

app.use("/api/businesses", businessesRouter);
app.use("/api/review", reviewRouter);
app.use("/api/statistics", statisticsRouter);
app.use("/api/alerts", alertsRouter);
app.use("/api/credit", creditRouter);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "服务器内部错误", message: err.message });
});

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════════════════════════╗
  ║                                                                  ║
  ║   海岛民宿餐饮经营户备案管理系统 v2.0 已启动                        ║
  ║   （新增经营信用监管功能）                                         ║
  ║                                                                  ║
  ║   服务地址: http://localhost:${PORT}                                ║
  ║                                                                  ║
  ║   API 接口:                                                      ║
  ║     - 经营户管理:   GET/POST/PUT/DELETE  /api/businesses          ║
  ║     - 备案审核:     POST                  /api/review/:id         ║
  ║     - 统计分析:     GET                   /api/statistics         ║
  ║     - 旺季提醒:     GET                   /api/alerts             ║
  ║     - 信用监管:     GET/POST              /api/credit             ║
  ║       └─ 检查项配置: GET               /api/credit/inspection-items║
  ║       └─ 下户检查:   POST              /api/credit/inspections    ║
  ║       └─ 信用处置:   POST              /api/credit/disposals      ║
  ║       └─ 整改登记:   POST              /api/credit/disposals/:id  ║
  ║       └─ 整改复查:   POST              /api/credit/rectifications ║
  ║       └─ 红黑榜公示: GET               /api/credit/public-board   ║
  ║                                                                  ║
  ╚══════════════════════════════════════════════════════════════════╝
  `);
});
