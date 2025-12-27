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



//2. read files
//reader helper
function readFile(filePath){
    return fs.readFileSync(path.join(__dirname, filePath), "utf-8");
}
//applying helper to read code
const modelCode=readFile(files.model);
const controllerCode=readFile(files.controller);
const routeCode=readFile(files.route);
//note: So many tools add view parsing later, once flow is known as views dont export anything usually and are not easy to regex thats why no viewcode yet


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

//5. extracting routes
function getRoutes(code){
    const matches=[...code.matchAll(/router\.(get|post|put|delete)\(["'](.+?)["'],\s*(.+?)\)/g)];
    return matches.map(match=>{
        return{
        method: match[1].toUpperCase(),
        path: match[2],
        handler: match[3]
        }
    });
}

console.log("Exports from " + files.model + " => ", getExports(modelCode));
console.log("Exports from " + files.controller + " => ", getExports(controllerCode));

// console.log(getExports(routeCode)); no because route doesnt export functions.
// console.log(getImports(modelCode));  no because model doesnt import functions. it is leaf node. m-c-r
console.log("Imports inside " + files.controller + " => ", getImports(controllerCode));
console.log("Routes from " + files.route + " => ", getRoutes(routeCode));
