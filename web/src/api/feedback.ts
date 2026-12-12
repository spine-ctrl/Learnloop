import { z } from "zod";

import { apiPost } from "./client";

export const feedbackInputSchema = z.object({
  type: z.enum(["idea", "problem", "praise"]),
  message: z.string().trim().min(10, "Tell us a little more so we can help.").max(2000),
  page: z.string().max(200).optional(),
  contact_email: z.string().email("Enter a valid email address.").optional().or(z.literal("")),
});

export type FeedbackInput = z.infer<typeof feedbackInputSchema>;

const feedbackCreatedSchema = z.object({
  data: z.object({
    id: z.string(),
    type: z.string(),
    status: z.string(),
    created_at: z.string(),
  }),
});

export async function submitFeedback(input: FeedbackInput): Promise<void> {
  const parsed = feedbackInputSchema.parse(input);
  await apiPost<unknown>("/feedback", {
    type: parsed.type,
    message: parsed.message,
    page: parsed.page || undefined,
    contact_email: parsed.contact_email || undefined,
  }).then((body) => feedbackCreatedSchema.parse(body));
}
