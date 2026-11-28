import { db } from "./client";
import { resetDatabase, seedIfEmpty } from "./seed";

async function main() {
  const reset = process.argv.includes("--reset");
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DB_RESET !== "true") {
    console.error("本番データベースを書き換えるときは ALLOW_DB_RESET=true を付けてください。");
    process.exit(1);
  }

  const database = await db();
  if (reset) {
    await resetDatabase(database);
    console.log("データベースを空にして、見本データを入れました。");
    return;
  }
  const inserted = await seedIfEmpty(database);
  console.log(inserted ? "見本データを入れました。" : "すでにデータがあるので、何も足しませんでした。");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
