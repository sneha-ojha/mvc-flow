const express = require("express");
const router = express.Router();

const {
  home,
  listNotes,
  showNote
} = require("../controllers/noteController");

router.get("/", home);
router.get("/notes", listNotes);
router.get("/notes/:id", showNote);

module.exports = router;
