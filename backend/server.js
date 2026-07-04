require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const researchRoutes = require("./routes/researchRoutes");
const configRoutes = require("./routes/configRoutes");
const discordRoutes = require("./routes/discordRoutes");

const app = express();
const port = process.env.PORT || 3000;
const rootDir = path.join(__dirname, "..");

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"]
    }
  }
}));
app.use(cors({ origin: true }));
app.use(express.json({ limit: "2mb" }));
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false
}));

app.use(express.static(rootDir));
app.use("/reports", express.static(path.join(__dirname, "pdf")));

app.use("/api", researchRoutes);
app.use("/api", configRoutes);
app.use("/api", discordRoutes);

app.get("*", (req, res) => {
  res.sendFile(path.join(rootDir, "index.html"));
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.status || 500).json({
    error: error.publicMessage || error.message || "Unexpected server error"
  });
});

app.listen(port, () => {
  console.log(`CompanyIntel AI running at http://localhost:${port}`);
});
