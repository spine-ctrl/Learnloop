import { z } from "zod";

import { apiGet } from "./client";

export const healthSchema = z.object({
  data: z.object({
    status: z.string(),
    database: z.string(),
  }),
});

export type Health = z.infer<typeof healthSchema>;

export function getHealth(signal?: AbortSignal): Promise<Health> {
  return apiGet<Health>("/health", signal).then((value) =>
    healthSchema.parse(value),
  );
}
