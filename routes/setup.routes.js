// routes/setup.routes.js
const express = require("express");
const router = express.Router();
const { setupAdmin } = require("../controllers/setup.controller");

router.post("/init", setupAdmin);

module.exports = router;
