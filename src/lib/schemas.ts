import { z } from 'zod';

export const RoleSchema = z.enum(['CANDIDATE', 'HR', 'ADMIN']);
export type Role = z.infer<typeof RoleSchema>;

// Public sign-up is strictly limited to CANDIDATE or HR; ADMIN is provisioned server-side only.
export const SelfRegisterRoleSchema = z.enum(['CANDIDATE', 'HR']);

export const RegisterBodySchema = z
  .object({
    displayName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    role: SelfRegisterRoleSchema,
    companyName: z.string().trim().max(120).optional(),
  })
  .refine((data) => data.role !== 'HR' || (data.companyName && data.companyName.length >= 2), {
    message: 'Company name is required for HR accounts',
    path: ['companyName'],
  });

export const UserProfileSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().min(1),
  role: RoleSchema,
  companyName: z.string().optional(),
  createdAt: z.string(),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;

export const ExtractedOfferSchema = z.object({
  company: z.string().nullable(),
  role: z.string().nullable(),
  candidateName: z.string().nullable(),
  ctc: z.number().finite().nonnegative().nullable(),
  currency: z.string().nullable(),
  joiningDate: z.string().nullable(),
  hrName: z.string().nullable(),
  hrEmail: z.string().nullable(),
  location: z.string().nullable(),
  redFlags: z.array(z.string()).default([]),
});

export type ExtractedOffer = z.infer<typeof ExtractedOfferSchema>;

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

export const SaveOfferBodySchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(120),
  role: z.string().trim().min(1, 'Role is required').max(120),
  candidateName: z.string().trim().min(1, 'Candidate name is required').max(120),
  ctc: z.number().finite().nonnegative('CTC must be 0 or greater'),
  currency: z.string().trim().min(1, 'Currency is required').max(10),
  joiningDate: optionalTrimmedString(40),
  hrName: optionalTrimmedString(120),
  hrEmail: z
    .string()
    .trim()
    .email('Invalid HR email')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null))
    .transform((v) => v ?? null),
  location: optionalTrimmedString(120),
  redFlags: z.array(z.string().trim().max(300)).max(20).default([]),
  fileHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/i, 'Invalid SHA-256 hash')
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  fileName: optionalTrimmedString(255),
  mimeType: optionalTrimmedString(100),
});

export type SaveOfferBody = z.infer<typeof SaveOfferBodySchema>;

export const CreateConsentBodySchema = z.object({
  recipientEmail: z
    .string()
    .trim()
    .email('Valid recipient email is required')
    .transform((v) => v.toLowerCase()),
  expiresInHours: z.coerce.number().int().min(1).max(720).default(72),
});

export type CreateConsentBody = z.infer<typeof CreateConsentBodySchema>;

export const ReasonCategorySchema = z.enum([
  'SECURITY_DEPOSIT_FEE',
  'FAKE_DOMAIN_IMPERSONATION',
  'FORGED_LETTER',
  'OTHER',
]);

export const CreateReportBodySchema = z.object({
  offerId: optionalTrimmedString(80),
  companyName: z.string().trim().min(2, 'Company name is required').max(120),
  hrEmail: z
    .string()
    .trim()
    .email('Invalid HR email')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null))
    .transform((v) => v ?? null),
  reasonCategory: ReasonCategorySchema,
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  evidenceSummary: z.string().trim().min(5, 'Evidence summary is required').max(2000),
});

export const ReviewReportBodySchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  adminNotes: z.string().trim().min(3, 'Admin notes are required').max(1000),
});
