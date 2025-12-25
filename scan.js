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


