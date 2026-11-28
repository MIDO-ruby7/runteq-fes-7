import { isAdminLogin } from "@/lib/config";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db/client";
import { entriesCsvRows } from "@/lib/db/queries";
import { formatCsvDate } from "@/lib/format";
import { getDbUser } from "@/lib/auth";

export async function GET() {
  const user = await getDbUser();
  if (!user || !isAdminLogin(user.login)) {
    return new Response("運営だけが書き出せます。", { status: 403 });
  }
  const database = await db();
  const rows = await entriesCsvRows(database);
  const csv = toCsv(
    [
      "id",
      "name",
      "description",
      "app_url",
      "repo_url",
      "tech_stack",
      "entry_type",
      "team_member_names",
      "team_github_logins",
      "category",
      "owner_login",
      "owner_name",
      "hidden",
      "vote_count",
      "created_at",
    ],
    rows.map((entry) => [
      entry.id,
      entry.name,
      entry.description,
      entry.appUrl,
      entry.repoUrl,
      entry.techStack,
      entry.entryType,
      entry.teamMemberNames,
      entry.teamGithubLogins.join(" "),
      entry.category,
      entry.ownerLogin,
      entry.ownerName,
      entry.hidden,
      entry.voteCount,
      formatCsvDate(entry.createdAt),
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=runteq-fes-entries.csv",
    },
  });
}
