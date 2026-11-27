// Gera src/brand/saipos/assets.generated.ts a partir dos SVGs oficiais em src/brand/saipos/assets/.
// Os arquivos originais não são alterados: cada SVG vira um data URI (continua vetorial), usado
// isoladamente em <img> ou máscara CSS. Isso evita o conflito das classes internas .cls-1/.cls-2,
// que são iguais em todos os arquivos, e embute os assets no player exportado (HTML/SCORM).
// Uso: npm run brand
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "src/brand/saipos/assets");
const files = readdirSync(dir).filter((f) => f.endsWith(".svg")).sort();

const key = (f) => f.replace(/\.svg$/, "").replace(/-(\w)/g, (_, c) => c.toUpperCase());
const lines = files.map((f) => {
  const b64 = readFileSync(path.join(dir, f)).toString("base64");
  return `  ${key(f)}: "data:image/svg+xml;base64,${b64}",`;
});

writeFileSync(
  path.join(root, "src/brand/saipos/assets.generated.ts"),
  `// Arquivo gerado por scripts/generate-brand-assets.mjs — não edite à mão.\n` +
    `// Fonte: src/brand/saipos/assets/*.svg (originais oficiais da Saipos, sem alterações).\n` +
    `export const SAIPOS_ASSETS = {\n${lines.join("\n")}\n} as const;\n\n` +
    `export type SaiposAsset = keyof typeof SAIPOS_ASSETS;\n`,
);
console.log(`✓ ${files.length} assets → src/brand/saipos/assets.generated.ts`);
