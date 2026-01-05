const express = require("express");
const app = express();

app.set("view engine", "ejs");
app.set("views", __dirname + "/views");

const noteRoutes = require("./routes/noteRoutes");
app.use(noteRoutes);

app.listen(3000, () => {
  console.log("Notes app running at http://localhost:3000");
});
