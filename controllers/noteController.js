const {
  getAllNotes,
  getNoteById,
  searchNotesByName
} = require("../models/noteModel");

function home(req, res) {
  res.render("home");
}

function listNotes(req, res) {
  const query = req.query.q;
  const notes = query
    ? searchNotesByName(query)
    : getAllNotes();

  res.render("notes", { notes, query });
}

function showNote(req, res) {
  const note = getNoteById(req.params.id);
  res.render("noteDetail", { note });
}

module.exports = {
  home,
  listNotes,
  showNote
};
