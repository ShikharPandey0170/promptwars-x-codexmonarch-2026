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
