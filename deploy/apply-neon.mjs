import fs from "node:fs";
import { neon } from "@neondatabase/serverless";

function splitSql(script) {
  const statements = [];
  let current = "";
  let dollars = 0;
  for (const line of script.split("\n")) {
    const trimmed = line.trim();
    if (dollars === 0 && (trimmed === "" || trimmed.startsWith("--"))) continue;
    dollars += trimmed.match(/\$\$/g)?.length ?? 0;
    current += `${line}\n`;
    if (dollars % 2 === 0 && trimmed.endsWith(";")) {
      statements.push(current.trim());
      current = "";
      dollars = 0;
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

const url = process.env.NEON_DATABASE_URL;
if (!url) {
  console.error("NEON_DATABASE_URL がありません。");
  process.exit(1);
}

const sql = neon(url);
const script = fs.readFileSync(new URL("./neon.sql", import.meta.url), "utf8");
for (const statement of splitSql(script)) {
  await sql.query(statement);
}
console.log("Neon のスキーマを適用しました。");
