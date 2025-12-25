//read files as text
//using string matching

//1.harcoding file paths
const fs = require("fs");
const path = require("path");

const files = {
    model: "models/itemModel.js",
    controller: "controllers/itemController.js",
    view: "views/items.ejs",
    route: "routes/itemRoutes.js"
};

//2. helper to read file
function readFile(filePath){
    return fs.readFileSync(path.join(__dirname, filePath), "utf-8");
}

//3.extracting export functions-object approach as module.exports{a, b, c }
function getExports(code){
    const match = code.match(/module\.exports\s*=\s*{([^}]+)}/);
    if(!match) return [];

    return match[1].split(",").map(fn=>fn.trim()).filter(Boolean);
}

//4.extracting import functions-list approach as require("a"); require("./b"); etc
function getImports(code){
    const matches=[...code.matchAll(/require\(["'](.+?)["']\)/g)];
    return matches.map(match=>match[1]).filter(Boolean);
}

