import { z } from 'zod';

export const memberRoles = ['staff', 'owner'] as const;
export const memberRoleSchema = z.enum(memberRoles);
export type MemberRole = z.infer<typeof memberRoleSchema>;

export const signInProviders = ['google'] as const;
export type SignInProvider = (typeof signInProviders)[number];

export const meSchema = z.object({
  /** Null for a visitor without a session. */
  user: z
    .object({
      id: z.uuid(),
      name: z.string(),
      email: z.string(),
      /** Made a reservation without signing in. The name and email are placeholders. */
      isAnonymous: z.boolean(),
    })
    .nullable(),
  /** The providers this deployment has keys for. */
  providers: z.array(z.enum(signInProviders)),
  /** May publish and hide restaurants. */
  isAdmin: z.boolean(),
  memberships: z.array(
    z.object({
      restaurantId: z.uuid(),
      slug: z.string(),
      name: z.string(),
      role: memberRoleSchema,
    }),
  ),
});
export type Me = z.infer<typeof meSchema>;
