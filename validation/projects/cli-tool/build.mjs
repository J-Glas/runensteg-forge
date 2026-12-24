import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
writeFileSync("dist/bundle.js", "// built artifact\nconsole.log('hi');\n");
