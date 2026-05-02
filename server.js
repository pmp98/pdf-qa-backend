require("./models");
const app = require("./app");

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`PDF Q&A API listening on port ${port}`);
});
