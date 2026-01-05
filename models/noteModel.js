const notes = [
  { id: 1, name: "Shopping", content: "Buy milk, bread, eggs" },
  { id: 2, name: "Study", content: "Revise MVC and Express" },
  { id: 3, name: "Ideas", content: "Build dependency scanner tool" }
];

function getAllNotes() {
  return notes;
}

function getNoteById(id) {
  return notes.find(note => note.id === Number(id));
}

function searchNotesByName(query) {
  return notes.filter(note =>
    note.name.toLowerCase().includes(query.toLowerCase())
  );
}

module.exports = {
  getAllNotes,
  getNoteById,
  searchNotesByName
};
