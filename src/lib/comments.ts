export type CommentRow = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: number;
  name: string;
  login: string;
  avatarUrl?: string | null;
  author: boolean;
  own?: boolean;
  edited?: boolean;
  stamps: { stamp: string; count: number }[];
  hearts: number;
  mine: string[];
};

export type CommentThread = CommentRow & { replies: CommentRow[] };

export function threadComments(rows: CommentRow[]): CommentThread[] {
  const tops = rows.filter((row) => !row.parentId);
  const topIds = new Set(tops.map((row) => row.id));
  const replies = new Map<string, CommentRow[]>();
  for (const row of rows) {
    if (!row.parentId || !topIds.has(row.parentId)) continue;
    const list = replies.get(row.parentId) ?? [];
    list.push(row);
    replies.set(row.parentId, list);
  }
  return tops
    .map((row) => ({
      ...row,
      replies: (replies.get(row.id) ?? []).sort((a, b) => a.createdAt - b.createdAt),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function replyParentAllowed(parent: { id: string; entryId: string; parentId: string | null; hidden: number } | null, entryId: string) {
  if (!parent) return "missing" as const;
  if (parent.entryId !== entryId) return "missing" as const;
  if (parent.hidden !== 0) return "hidden" as const;
  if (parent.parentId) return "too-deep" as const;
  return "ok" as const;
}
