import { pgTable, text, serial, timestamp, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const aiInteractionTypeEnum = pgEnum("ai_interaction_type", ["study_companion", "integrity_check"]);

export const aiInteractionsTable = pgTable("ai_interactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  type: aiInteractionTypeEnum("type").notNull(),
  tokensUsed: integer("tokens_used").notNull().default(0),
  requestPayload: text("request_payload"),
  responsePayload: text("response_payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAIInteractionSchema = createInsertSchema(aiInteractionsTable).omit({ id: true, createdAt: true });
export type InsertAIInteraction = z.infer<typeof insertAIInteractionSchema>;
export type AIInteraction = typeof aiInteractionsTable.$inferSelect;
