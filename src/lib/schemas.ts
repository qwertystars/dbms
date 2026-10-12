import { z } from "zod";
import { helpRequestStatusEnum, workFieldEnum } from "~/db/schema";

export const uuidSchema = z.string().min(1).max(64);

export const roleSchema = z.enum(["CREATOR", "EDITOR", "VIEWER"]);
export const invitationRoleSchema = z.enum(["EDITOR", "VIEWER"]);
export const reactionTypeSchema = z.enum(["LIKE", "LOVE", "LAUGH", "SAD"]);
export const mediaPurposeSchema = z.enum(["ACCOUNT_AVATAR", "PERSON_PROFILE", "POST_ATTACHMENT"]);

export const familyCreateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
});

export const familyUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional().nullable(),
});

export const workFieldSchema = z.enum(workFieldEnum);

// A short free-text tag such as a skill ("visa paperwork") or a city.
const tagSchema = z.string().trim().min(1).max(40);

// Trims, drops duplicates (case-insensitively) and keeps the first spelling.
const tagListSchema = z
  .array(tagSchema)
  .max(20)
  .transform((tags) => {
    const seen = new Set<string>();
    return tags.filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

export const personCreateSchema = z.object({
  name: z.string().min(1).max(255),
  gender: z.string().min(1).max(50),
  dateOfBirth: z.string().date().optional().nullable(),
  dateOfDeath: z.string().date().optional().nullable(),
  heightCm: z.coerce.number().positive().optional().nullable(),
  weightKg: z.coerce.number().positive().optional().nullable(),
  address: z.string().max(1000).optional().nullable(),
  email: z.string().email().max(255).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  occupation: z.string().max(255).optional().nullable(),
  organization: z.string().trim().max(160).optional().nullable(),
  workField: workFieldSchema.optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  educationDegree: z.string().trim().max(160).optional().nullable(),
  educationInstitution: z.string().trim().max(160).optional().nullable(),
  skills: tagListSchema.optional(),
  helpTopics: tagListSchema.optional(),
  openToHelp: z.boolean().optional(),
  biography: z.string().max(5000).optional().nullable(),
  profileMediaId: uuidSchema.optional().nullable(),
});

export const personUpdateSchema = personCreateSchema.partial();

export const parentChildEdgeSchema = z.object({
  parentPersonId: uuidSchema,
  childPersonId: uuidSchema,
});

export const invitationCreateSchema = z.object({
  email: z.string().email().max(255).optional(),
  role: invitationRoleSchema,
});

export const membershipUpdateSchema = z.object({
  role: z.enum(["EDITOR", "VIEWER"]),
});

export const ownershipTransferSchema = z.object({
  newCreatorMembershipId: uuidSchema,
});

export const postCreateSchema = z.object({
  body: z.string().min(1).max(5000),
});

export const postUpdateSchema = z.object({
  body: z.string().min(1).max(5000),
});

export const commentCreateSchema = z.object({
  body: z.string().min(1).max(2000),
});

export const commentUpdateSchema = commentCreateSchema;

export const reactionSchema = z.object({
  type: reactionTypeSchema,
});

const optionalBool = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true"));

export const directoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  field: workFieldSchema.optional(),
  skill: z.string().trim().max(40).optional(),
  city: z.string().trim().max(120).optional(),
  organization: z.string().trim().max(160).optional(),
  openToHelp: optionalBool,
  includeDeceased: optionalBool,
});

export const helpRequestCreateSchema = z.object({
  title: z.string().trim().min(3).max(140),
  details: z.string().trim().max(2000).optional().nullable(),
  workField: workFieldSchema.optional().nullable(),
  skill: tagSchema.optional().nullable(),
  city: z.string().trim().min(1).max(120).optional().nullable(),
});

export const helpRequestUpdateSchema = helpRequestCreateSchema
  .partial()
  .extend({ status: z.enum(helpRequestStatusEnum).optional() })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to change.");

export const helpRequestListQuerySchema = z.object({
  status: z.enum(["open", "resolved", "all"]).default("open"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const helpReplyCreateSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  offer: z.boolean().default(false),
});

export const friendRequestSchema = z.object({
  accountId: uuidSchema,
});

export const uploadIntentSchema = z.object({
  purpose: mediaPurposeSchema,
  familyId: uuidSchema.optional(),
  mimeType: z.string().min(1).max(255),
  size: z.coerce
    .number()
    .positive()
    .max(50 * 1024 * 1024),
});

export const uploadCompleteSchema = z.object({
  sha256: z
    .string()
    .regex(/^[a-fA-F0-9]{64}$/)
    .optional(),
});

export const accountUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
});

export const authConfigSchema = z.object({
  provider: z.enum(["oidc", "google"]),
  devSignIn: z.boolean(),
  googleSignIn: z.boolean(),
});

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(32)
  .regex(/^[a-z][a-z0-9_]*$/, "Use 3–32 letters, numbers or underscores, starting with a letter.");
export const passwordSchema = z.string().min(12).max(128);
export const passwordLoginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1).max(128),
});
export const passwordRegisterSchema = passwordLoginSchema.extend({
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(100),
});
export const credentialsSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  currentPassword: z.string().max(128).optional(),
});
