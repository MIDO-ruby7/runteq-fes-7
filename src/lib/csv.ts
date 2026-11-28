function cell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replaceAll('"', '""')}"`;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const lines = [headers.map((header) => cell(header)).join(",")];
  for (const row of rows) lines.push(row.map((value) => cell(value)).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
