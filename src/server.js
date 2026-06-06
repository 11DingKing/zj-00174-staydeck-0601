const express = require("express");
const cors = require("cors");
const { initDatabase } = require("./db");
const { seed } = require("./seed");

const businessesRouter = require("./businesses");
const reviewRouter = require("./review");
const statisticsRouter = require("./statistics");
const alertsRouter = require("./alerts");

const app = express();
const PORT = process.env.PORT || 3005;

app.use(cors());
app.use(express.json());

initDatabase();
seed();

app.get("/", (req, res) => {
  res.json({
    name: "海岛民宿餐饮经营户备案管理系统",
    version: "1.0.0",
    endpoints: {
      businesses: "/api/businesses",
      review: "/api/review",
      statistics: "/api/statistics",
      alerts: "/api/alerts",
    },
  });
});

app.use("/api/businesses", businessesRouter);
app.use("/api/review", reviewRouter);
app.use("/api/statistics", statisticsRouter);
app.use("/api/alerts", alertsRouter);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "服务器内部错误", message: err.message });
});

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════════════════╗
  ║                                                          ║
  ║   海岛民宿餐饮经营户备案管理系统已启动                       ║
  ║                                                          ║
  ║   服务地址: http://localhost:${PORT}                        ║
  ║                                                          ║
  ║   API 接口:                                              ║
  ║     - 经营户管理:   GET/POST/PUT/DELETE  /api/businesses  ║
  ║     - 备案审核:     POST                  /api/review/:id ║
  ║     - 统计分析:     GET                   /api/statistics ║
  ║     - 旺季提醒:     GET                   /api/alerts     ║
  ║                                                          ║
  ╚══════════════════════════════════════════════════════════╝
  `);
});
