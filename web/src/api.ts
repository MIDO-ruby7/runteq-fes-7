export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "読み込めませんでした。");
  return data;
}

export type SessionUser = { id: string; githubId: string; login: string; name: string; avatarUrl: string | null; nickname: string | null; iconKey: string | null; isAdmin: boolean } | null;

export type Shot = { id?: string; path: string; alt: string; cover: boolean };
