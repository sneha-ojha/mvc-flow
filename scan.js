const fs = require("fs");
const path = require("path");

// ---------- CONFIG ----------
const ROOT_DIR = __dirname;
const SCAN_DIRS = ["models", "controllers", "routes", "views"];

// ---------- HELPERS ----------
function readFile(filePath) {
  return fs.readFileSync(filePath, "utf-8");
}

function getRole(fileName) {
  if (fileName.includes("Model")) return "model";
  if (fileName.includes("Controller")) return "controller";
  if (fileName.includes("Route")) return "route";
  if (fileName.endsWith(".ejs")) return "view";
  return "unknown";
}

// Recursive function to get all files in nested directories
function getAllFiles(dirPath, arrayOfFiles) {
  const files = fs.readdirSync(dirPath);

  arrayOfFiles = arrayOfFiles || [];

  files.forEach(function(file) {
    if (fs.statSync(dirPath + "/" + file).isDirectory()) {
      arrayOfFiles = getAllFiles(dirPath + "/" + file, arrayOfFiles);
    } else {
      arrayOfFiles.push(path.join(dirPath, "/", file));
    }
  });

  return arrayOfFiles;
}

// ---------- REGEX EXTRACTORS ----------
function getExports(code) {
  const match = code.match(/module\.exports\s*=\s*{([^}]+)}/);
  if (!match) return [];
  return match[1].split(",").map(fn => fn.trim()).filter(Boolean);
}

function getImports(code) {
  const matches = [...code.matchAll(/require\(["'](.+?)["']\)/g)];
  return matches.map(m => m[1]);
}

function getRoutes(code) {
  const matches = [...code.matchAll(/router\.(get|post|put|delete)\(["'](.+?)["'],\s*(\w+)/g)];
  return matches.map(m => ({
    method: m[1].toUpperCase(),
    path: m[2],
    handler: m[3]
  }));
}

function getRenderedViews(code) {
  const matches = [...code.matchAll(/res\.render\(['"](.+?)['"]/g)];
  return matches.map(m => `views/${m[1]}.ejs`);
}

// ---------- MAIN SCAN ----------
const files = {};

SCAN_DIRS.forEach(dir => {
  const fullDir = path.join(ROOT_DIR, dir);
  if (!fs.existsSync(fullDir)) return;

  // Use the recursive helper instead of readdirSync
  const allFiles = getAllFiles(fullDir);

  allFiles.forEach(fullPath => {
    // Get path relative to ROOT_DIR (e.g., controllers/admin/userController.js)
    const relPath = path.relative(ROOT_DIR, fullPath);
    const fileName = path.basename(fullPath);

    const role = getRole(fileName);
    const entry = { role };

    if (role !== "view") {
      const code = readFile(fullPath);

      if (role === "model" || role === "controller") {
        entry.exports = getExports(code);
        entry.imports = getImports(code);

        if (role === "controller") {
          const calls = [...code.matchAll(/\b(\w+)\(/g)].map(m => m[1]);
          entry.calls = calls.filter(fn => !entry.exports.includes(fn));
          entry.renders = getRenderedViews(code);
        }
      }

      if (role === "route") {
        entry.routes = getRoutes(code);
      }
    }

    files[relPath] = entry;
  });
});

// ---------- BUILD MODEL.usedBy ----------
for (const [file, info] of Object.entries(files)) {
  if (info.role === "controller" && info.imports) {
    info.imports.forEach(imp => {
      const modelFile = Object.keys(files).find(f => f.endsWith(imp.replace("../", "")));
      if (modelFile) {
        if (!files[modelFile].usedBy) files[modelFile].usedBy = [];
        info.calls.forEach(fn => {
          const entry = `${file}.${fn}()`;
          if (!files[modelFile].usedBy.includes(entry)) files[modelFile].usedBy.push(entry);
        });
      }
    });
  }
}

// ---------- DEBUG OUTPUT ----------
console.log(JSON.stringify(files, null, 2));

/* ========================================================= */
/* Perspective 1: By File (STATIC DEPENDENCY VIEW) */
/* ========================================================= */
console.log("\n# Perspective 1: By File (STATIC DEPENDENCY VIEW)\n");

for (const [file, info] of Object.entries(files)) {
  console.log(`📄 ${file}`);
  console.log(`role: ${info.role}`);

  if (info.imports && info.imports.length) {
    console.log("imports:");
    info.imports.forEach(i => console.log(`  - ${i}()`));
  }

  if (info.exports && info.exports.length) {
    console.log("exports:");
    info.exports.forEach(e => console.log(`  - ${e}()`));
  }

  if (info.routes) {
    console.log("routes:");
    info.routes.forEach(r =>
      console.log(`  - ${r.method} ${r.path} → ${r.handler}()`));
  }

  if (info.usedBy) {
    console.log("used by:");
    info.usedBy.forEach(u => console.log(`  - ${u}`));
  }

  if (info.renders) {
    console.log("renders:");
    info.renders.forEach(v => console.log(`  - ${v}`));
  }

  console.log("");
}

/* ========================================================= */
/* Perspective 2: By MVC Role (ARCHITECTURAL VIEW) */
/* ========================================================= */
console.log("# Perspective 2: By MVC Role (ARCHITECTURAL VIEW)\n");

const roles = { model: [], controller: [], route: [], view: [] };
for (const [file, info] of Object.entries(files)) {
  roles[info.role].push({ file, info });
}

for (const role of Object.keys(roles)) {
  console.log(role.toUpperCase());
  roles[role].forEach(({ file, info }) => {
    console.log(`  ${file}`);
    if (info.exports) info.exports.forEach(fn => console.log(`    - ${fn}()`));
  });
  console.log("");
}

/* ========================================================= */
/* Perspective 3: By Function (IMPACT VIEW) */
/* ========================================================= */
console.log("# Perspective 3: By Function (IMPACT VIEW)\n");

const functionMap = {};
for (const [file, info] of Object.entries(files)) {
  if (info.exports) info.exports.forEach(fn => {
    functionMap[fn] = functionMap[fn] || { definedIn: [], usedBy: [], renders: [] };
    functionMap[fn].definedIn.push(file);
  });

  if (info.calls) info.calls.forEach(fn => {
    functionMap[fn] = functionMap[fn] || { definedIn: [], usedBy: [], renders: [] };
    functionMap[fn].usedBy.push(file);
  });

  if (info.renders) info.renders.forEach(v => {
    info.exports.forEach(fn => {
      functionMap[fn].renders.push(v);
    });
  });
}

for (const [fn, meta] of Object.entries(functionMap)) {
  console.log(`${fn}()`);
  console.log("  defined in:");
  meta.definedIn.forEach(f => console.log(`    - ${f}`));
  console.log("  used by:");
  meta.usedBy.forEach(u => console.log(`    - ${u}`));
  if (meta.renders.length) {
    console.log("  renders:");
    meta.renders.forEach(v => console.log(`    - ${v}`));
  }
  console.log("");
}
/* Perspective 4: Request Flow (MENTAL MODEL VIEW) */
console.log("# Perspective 4: Request Flow (MENTAL MODEL VIEW)\n");

const modelFunctions = Object.values(files)
  .filter(f => f.role === "model")
  .flatMap(f => f.exports || []);

for (const [file, info] of Object.entries(files)) {
  if (info.role === "route") {
    info.routes.forEach(r => {
      console.log(`${r.method} ${r.path}`);
      console.log(`  → ${file}`);

      const controller = Object.entries(files).find(([_, f]) =>
        f.exports?.includes(r.handler)
      );

      if (controller) {
        console.log(`    → ${controller[0]}.${r.handler}()`);

        const calls = controller[1].calls || [];
        calls.forEach(fn => {
          if (modelFunctions.includes(fn)) {
            console.log(`      → model.${fn}()`);
          }
        });

        (controller[1].renders || []).forEach(v =>
          console.log(`      → render ${v}`)
        );
      }

      console.log("");
    });
  }
}