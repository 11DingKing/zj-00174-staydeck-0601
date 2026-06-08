const { initDatabase } = require("./db");
const { runSeed } = require("./seeds");

function seed() {
  initDatabase();
  runSeed();
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
