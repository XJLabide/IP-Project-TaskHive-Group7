import type { MarketplaceActor } from "@/lib/domain/access";
import { viewerSnapshot, type ViewerSnapshot } from "./presentation";

export const previewKinds = [
  "guest",
  "incomplete",
  "participant",
  "admin",
] as const;

export type PreviewKind = (typeof previewKinds)[number];

/** Demo identities are available only on the dedicated non-production gallery. */
export function isPreviewSurface(pathname: string, nodeEnv: string): boolean {
  return nodeEnv !== "production" && (pathname === "/preview" || pathname === "/preview/chats");
}

const complete = {
  name: "Ana Reyes",
  emailVerified: true,
  ageAttested: true,
} as const;

function actor(overrides: Partial<MarketplaceActor>): MarketplaceActor {
  return {
    id: "user_demo",
    signedIn: true,
    name: complete.name,
    emailVerified: complete.emailVerified,
    ageAttested: complete.ageAttested,
    isAdmin: false,
    ...overrides,
  };
}

const demoActors: Record<PreviewKind, MarketplaceActor | null> = {
  guest: null,
  incomplete: actor({
    name: "Ana Reyes",
    emailVerified: true,
    ageAttested: false,
  }),
  participant: actor({}),
  admin: actor({ isAdmin: true }),
};

/** Deterministic viewers used by the demo state switcher and the state gallery. */
export const demoViewers: Record<PreviewKind, ViewerSnapshot> = Object.fromEntries(
  previewKinds.map((kind) => [kind, viewerSnapshot(demoActors[kind])]),
) as Record<PreviewKind, ViewerSnapshot>;

export function previewViewer(
  kind: PreviewKind | null,
  fallback: ViewerSnapshot,
): ViewerSnapshot {
  return kind ? demoViewers[kind] : fallback;
}
