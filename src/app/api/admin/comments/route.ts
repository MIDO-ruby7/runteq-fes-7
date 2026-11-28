import { desc, eq } from "drizzle-orm";
import { getDbUser } from "@/lib/auth";
import { isAdminLogin } from "@/lib/config";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db/client";
import { comments, entries, users } from "@/lib/db/schema";
import { formatCsvDate } from "@/lib/format";

export async function GET() {
  const user = await getDbUser();
  if (!user || !isAdminLogin(user.login)) return new Response("運営だけが書き出せます。", { status: 403 });
  const rows = await (await db())
    .select({
      id: comments.id,
      body: comments.body,
      hidden: comments.hidden,
      createdAt: comments.createdAt,
      author: users.githubLogin,
      app: entries.name,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .innerJoin(entries, eq(comments.entryId, entries.id))
    .orderBy(desc(comments.createdAt));
  const csv = toCsv(
    ["id", "app", "author", "body", "hidden", "created_at"],
    rows.map((row) => [row.id, row.app, row.author, row.body, row.hidden, formatCsvDate(row.createdAt)]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=runteq-fes-comments.csv",
    },
  });
}
