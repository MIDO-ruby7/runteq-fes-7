import type { VoteNote } from "./db/queries";

export function voteNotesCsv(notes: VoteNote[]): string {
  const header = ["アプリ", "作成者", "ひとこと"];
  const lines = notes.map((note) => [note.entryName, note.author, note.comment].map(csvCell).join(","));
  return `\uFEFF${[header.join(","), ...lines].join("\n")}\n`;
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
