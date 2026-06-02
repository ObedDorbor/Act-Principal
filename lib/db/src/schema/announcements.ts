import { pgTable, serial, timestamp, integer, text, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { classesTable } from "./classes";

export const announcementTargetEnum = pgEnum("announcement_target", ["student", "teacher", "all"]);
export const announcementTypeEnum = pgEnum("announcement_type", ["general", "quiz", "test", "assignment", "meeting"]);

export const announcementsTable = pgTable("announcements", {
  id: serial("id").primaryKey(),
  authorId: integer("author_id").notNull().references(() => usersTable.id),
  title: text("title").notNull(),
  body: text("body").notNull(),
  targetRole: announcementTargetEnum("target_role").notNull().default("all"),
  type: announcementTypeEnum("type").notNull().default("general"),
  classId: integer("class_id").references(() => classesTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAnnouncementSchema = createInsertSchema(announcementsTable).omit({ id: true, createdAt: true });
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type Announcement = typeof announcementsTable.$inferSelect;
