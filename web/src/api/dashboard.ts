import { z } from "zod";

import { apiGet } from "./client";

const statsSchema = z.object({
  saved: z.number(),
  studied: z.number(),
  to_study: z.number(),
});

const subjectProgressSchema = z.object({
  category: z.string(),
  tint: z.string(),
  saved: z.number(),
  studied: z.number(),
});

const continueStudyingSchema = z.object({
  id: z.string(),
  title: z.string(),
  last_opened_at: z.string(),
  saved: z.boolean(),
  tint: z.string(),
});

const updatesSchema = z.object({
  type: z.string(),
  title: z.string(),
  date: z.string(),
  resource_id: z.string().nullable(),
  resource_title: z.string().nullable(),
  note: z.string().nullable(),
  body: z.string().nullable(),
  announcement_id: z.string().nullable(),
  level: z.number().nullable(),
});

const dashboardSchema = z.object({
  data: z.object({
    greeting: z.string(),
    search_suggestion: z.string(),
    stats: statsSchema,
    subject_progress: z.array(subjectProgressSchema),
    continue_studying: z.array(continueStudyingSchema),
    uploads: z.object({
      published: z.number(),
      pending: z.number(),
      needs_changes: z.number(),
      rejected: z.number(),
    }),
    impact: z.object({
      level: z.number(),
      level_label: z.string(),
      approved_uploads: z.number(),
      next_level_at: z.number(),
      percent_to_next: z.number(),
    }),
    weekly_views: z.array(z.object({ week: z.string(), views: z.number() })),
    updates: z.array(updatesSchema),
    top_contributors: z.array(
      z.object({
        user_id: z.string(),
        display_name: z.string(),
        main_subject: z.string().nullable(),
        grade: z.number().nullable(),
        shared: z.number(),
      }),
    ),
  }),
});

export type Dashboard = z.infer<typeof dashboardSchema>["data"];
export type DashboardUpdate = z.infer<typeof updatesSchema>;
export type SubjectProgress = z.infer<typeof subjectProgressSchema>;

export function getDashboard(signal?: AbortSignal): Promise<Dashboard> {
  return apiGet<unknown>("/me/dashboard", signal).then(
    (body) => dashboardSchema.parse(body).data,
  );
}
