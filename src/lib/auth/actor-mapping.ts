import type { Prisma } from "@prisma/client";
import type { MarketplaceActor } from "@/lib/domain/access";

export const actorUserSelect = {
  id: true,
  name: true,
  emailVerified: true,
  ageAttestedAt: true,
  isAdmin: true,
} satisfies Prisma.UserSelect;

type ActorUser = Prisma.UserGetPayload<{ select: typeof actorUserSelect }>;

export function toMarketplaceActor(user: ActorUser): MarketplaceActor {
  return {
    id: user.id,
    signedIn: true,
    name: user.name,
    emailVerified: user.emailVerified,
    ageAttested: user.ageAttestedAt !== null,
    isAdmin: user.isAdmin,
  };
}
