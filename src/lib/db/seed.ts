import { answers, comments, entries, reactions, users, videoJobs, votes } from "./schema";
import type { FestivalDb } from "./client";
import { seedEntries, seedUsers, seedVotes } from "./seed-data";

export async function seedIfEmpty(database: FestivalDb): Promise<boolean> {
  const existing = await database.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return false;

  await database.transaction(async (tx) => {
    const again = await tx.select({ id: users.id }).from(users).limit(1);
    if (again.length > 0) return;
    await tx.insert(users).values([...seedUsers]);
    await tx.insert(entries).values([...seedEntries]);
    await tx.insert(votes).values([...seedVotes]);
  });
  return true;
}

export async function resetDatabase(database: FestivalDb): Promise<void> {
  await database.delete(reactions);
  await database.delete(comments);
  await database.delete(answers);
  await database.delete(videoJobs);
  await database.delete(votes);
  await database.delete(entries);
  await database.delete(users);
  await seedIfEmpty(database);
}
