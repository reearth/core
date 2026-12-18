// Compare two e2e runs: node e2e/mvt/compare.mjs baseline candidate [--tolerance=0]
// JSON observations must be equal; screenshots are compared per pixel (channel delta > 8 counts as different).
import fs from "node:fs";
import path from "node:path";

import { PNG } from "pngjs";

const [a, b] = process.argv.slice(2).filter(x => !x.startsWith("--"));
const tol = Number((process.argv.find(x => x.startsWith("--tolerance=")) ?? "--tolerance=0").split("=")[1]);
const dir = n => path.resolve(process.cwd(), "e2e", "results", n);
let bad = 0;
const files = fs.readdirSync(dir(a)).sort();
for (const f of files) {
  const pa = path.join(dir(a), f), pb = path.join(dir(b), f);
  if (!fs.existsSync(pb)) { console.log("MISSING", f); bad++; continue; }
  if (f.endsWith(".json")) {
    const same = JSON.stringify(JSON.parse(fs.readFileSync(pa))) === JSON.stringify(JSON.parse(fs.readFileSync(pb)));
    if (!same) { console.log("DIFF json", f); bad++; }
  } else {
    const A = PNG.sync.read(fs.readFileSync(pa)), B = PNG.sync.read(fs.readFileSync(pb));
    let diff = 0;
    for (let i = 0; i < A.data.length; i += 4)
      if (Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])) > 8) diff++;
    if (diff > tol) { console.log(`DIFF png  ${f}: ${diff} px`); bad++; }
  }
}
console.log(`${files.length} files compared, ${bad} differences`);
process.exit(bad ? 1 : 0);
