export type SqlClient = {
  exec(statement: string): Promise<void>;
  query(statement: string, args?: unknown[]): Promise<Record<string, unknown>[]>;
};

export function toPostgres(statement: string, args: unknown[] = []): { text: string; args: unknown[] } {
  let index = 0;
  const text = statement.replace(/\?/g, () => `$${++index}`);
  return { text, args };
}

export function splitSql(script: string): string[] {
  const statements: string[] = [];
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
