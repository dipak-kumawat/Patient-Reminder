import { z } from 'zod';

const PHONE_REGEX = /^[+]?[0-9\s\-().]{7,20}$/;

export const patientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Patient name must be at least 2 characters.')
    .max(100, 'Patient name is too long.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || PHONE_REGEX.test(val),
      'Enter a valid phone number (7–20 digits) or leave blank.',
    ),
  note: z.string().trim().max(500, 'Note cannot exceed 500 characters.'),
});

export type PatientFormValues = z.infer<typeof patientSchema>;

export const templateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Template name must be at least 2 characters.')
    .max(100, 'Template name is too long.'),
  description: z.string().trim().max(300, 'Description cannot exceed 300 characters.'),
});

export type TemplateFormValues = z.infer<typeof templateSchema>;

export const stageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Stage name must be at least 2 characters.')
    .max(100, 'Stage name is too long.'),
  timingType: z.enum(['AT_MAIN', 'HOURS_AFTER', 'NEXT_DAY_TIME', 'DAYS_AFTER_TIME']),
  hoursAfter: z.number().min(0).max(720),
  minutesAfter: z.number().min(0).max(59),
  daysAfter: z.number().min(0).max(365),
  timeOfDay: z.string().regex(/^\d{1,2}:\d{2}$/, 'Use HH:MM format.'),
});

export type StageFormValues = z.infer<typeof stageSchema>;
