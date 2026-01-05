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
function getAllFiles(dirPath, arrayOfFiles = []) {
  const files = fs.readdirSync(dirPath);

  files.forEach(function(file) {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

// ---------- REGEX EXTRACTORS ----------
function getExports(code) {
  const match = code.match(/module\.exports\s*=\s*{([^}]+)}/);
  if (!match) return [];
  // Handles both { fn } and { key: fn }
  return match[1].split(",").map(fn => fn.trim().split(":")[0]).filter(Boolean);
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

  const allFiles = getAllFiles(fullDir);

  allFiles.forEach(fullPath => {
    const relPath = path.relative(ROOT_DIR, fullPath);
    const fileName = path.basename(fullPath);

    const role = getRole(fileName);
    // Fixed: Added fullPath to entry to prevent TypeErrors in linking
    const entry = { role, fullPath }; 

    if (role !== "view") {
      const code = readFile(fullPath);

      entry.exports = getExports(code);
      entry.imports = getImports(code);

      if (role === "controller") {
        const calls = [...code.matchAll(/\b(\w+)\(/g)].map(m => m[1]);
        entry.calls = calls.filter(fn => !entry.exports.includes(fn) && fn !== 'require');
        entry.renders = getRenderedViews(code);
      }

      if (role === "route") {
        entry.routes = getRoutes(code);
      }
    }

    files[relPath] = entry;
  });
});

// ---------- LINKING LOGIC (The "usedBy" Fix) ----------
for (const [filePath, info] of Object.entries(files)) {
  if (info.role === "controller" && info.imports) {
    info.imports.forEach(impPath => {
      // Resolve absolute path to match files accurately regardless of nesting
      const absoluteImpPath = path.resolve(path.dirname(info.fullPath), impPath);
      
      const modelEntry = Object.entries(files).find(([_, f]) => {
        if (!f.fullPath) return false;
        const normalizedFile = f.fullPath.replace(/\.js$/, "");
        const normalizedImp = absoluteImpPath.replace(/\.js$/, "");
        return normalizedFile === normalizedImp;
      });

      if (modelEntry) {
        const [modelPath, modelInfo] = modelEntry;
        if (!modelInfo.usedBy) modelInfo.usedBy = [];
        
        info.calls.forEach(fn => {
          if (modelInfo.exports && modelInfo.exports.includes(fn)) {
            const entry = `${filePath}.${fn}()`;
            if (!modelInfo.usedBy.includes(entry)) modelInfo.usedBy.push(entry);
          }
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
/* ========================================================= */
/* Perspective 4: Detailed Request Flow (MENTAL MODEL VIEW) */
/* ========================================================= */

console.log("# Perspective 4: Request Flow (DETAILED MENTAL MODEL VIEW)\n");

/* -------------------------------------------------
   STEP 1: Build indexes
--------------------------------------------------*/

// functionName -> { file, role, calls, renders }
const functionIndex = {};

// controllerFile -> exported functions
const controllerExports = {};

// index all exported functions
for (const [file, info] of Object.entries(files)) {
  if (!info.exports) continue;

  info.exports.forEach(fn => {
    functionIndex[fn] = {
      file,
      role: info.role,
      calls: info.calls || [],
      renders: info.renders || []
    };

    if (info.role === "controller") {
      if (!controllerExports[file]) controllerExports[file] = [];
      controllerExports[file].push(fn);
    }
  });
}

/* -------------------------------------------------
   STEP 2: Recursive traversal (safe + readable)
--------------------------------------------------*/

function walkFunction(fnName, indent = "      ", visited = new Set()) {
  if (visited.has(fnName)) return;
  visited.add(fnName);

  const fn = functionIndex[fnName];
  if (!fn) return;

  // follow internal calls
  fn.calls.forEach(calledFn => {
    const target = functionIndex[calledFn];
    if (!target) return;

    console.log(
      `${indent}→ ${target.role.toUpperCase()}: ${target.file}.${calledFn}()`
    );

    walkFunction(calledFn, indent + "      ", visited);
  });

  // follow renders
  fn.renders.forEach(view => {
    console.log(`${indent}→ VIEW: ${view}`);
  });
}

/* -------------------------------------------------
   STEP 3: Route → Controller → Model/View flow
--------------------------------------------------*/

for (const [file, info] of Object.entries(files)) {
  if (info.role !== "route" || !info.routes) continue;

  info.routes.forEach(route => {
    console.log(`📍 ${route.method} ${route.path}`);
    console.log(`   → Route File: ${file}`);

    // find controller that exports this handler
    const controllerFile = Object.entries(controllerExports).find(
      ([_, fns]) => fns.includes(route.handler)
    )?.[0];

    if (!controllerFile) {
      console.log(`   → ⚠️ HANDLER NOT FOUND: ${route.handler}()\n`);
      return;
    }

    console.log(
      `   → CONTROLLER: ${controllerFile}.${route.handler}()`
    );

    walkFunction(route.handler);
    console.log("");
  });
}
