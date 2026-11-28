import { getDbUser } from "@/lib/auth";
import { isAdminLogin } from "@/lib/config";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db/client";
import { votesCsvRows } from "@/lib/db/queries";
import { formatCsvDate } from "@/lib/format";

export async function GET() {
  const user = await getDbUser();
  if (!user || !isAdminLogin(user.login)) {
    return new Response("運営だけが書き出せます。", { status: 403 });
  }
  const database = await db();
  const rows = await votesCsvRows(database);
  const csv = toCsv(
    ["vote_id", "voter_login", "entry_id", "entry_name", "app_url", "created_at"],
    rows.map((row) => [row.id, row.voterLogin, row.entryId, row.entryName, row.appUrl, formatCsvDate(row.createdAt)]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=runteq-fes-votes.csv",
    },
  });
}
