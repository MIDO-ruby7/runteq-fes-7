import type { NeonDatabase } from "drizzle-orm/neon-serverless";
import type * as schema from "./schema";

export type FestivalDb = NeonDatabase<typeof schema>;
