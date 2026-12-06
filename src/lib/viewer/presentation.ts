import {
  can,
  missingBasicProfileFields,
  type DenialCode,
  type MarketplaceActor,
} from "@/lib/domain/access";

export type ViewerKind = "guest" | "incomplete" | "participant";

export type ViewerSnapshot = {
  kind: ViewerKind;
  signedIn: boolean;
  isAdmin: boolean;
  emailVerified: boolean;
  displayName: string | null;
  profileImage: string | null;
  missingProfileFields: string[];
  canPost: boolean;
  canApply: boolean;
  canChat: boolean;
  denials: {
    post: DenialCode | null;
    apply: DenialCode | null;
    chat: DenialCode | null;
    assign: DenialCode | null;
  };
};

function denialCode(
  actor: MarketplaceActor | null,
  action: Parameters<typeof can>[1],
): DenialCode | null {
  const decision = can(actor, action);
  return decision.allowed ? null : decision.code;
}

/** Projects the access rules into everything the UI needs to render a viewer. */
export function viewerSnapshot(actor: MarketplaceActor | null, profileImage: string | null = null): ViewerSnapshot {
  const signedIn = Boolean(actor?.signedIn);
  const missingProfileFields = actor ? missingBasicProfileFields(actor) : [];

  return {
    kind: !signedIn ? "guest" : missingProfileFields.length ? "incomplete" : "participant",
    signedIn,
    isAdmin: actor?.isAdmin ?? false,
    emailVerified: actor?.emailVerified ?? false,
    displayName: actor?.name?.trim() || null,
    profileImage: signedIn ? profileImage : null,
    missingProfileFields,
    canPost: denialCode(actor, "post_task") === null,
    canApply: denialCode(actor, "apply_to_task") === null,
    canChat: denialCode(actor, "chat_about_task") === null,
    denials: {
      post: denialCode(actor, "post_task"),
      apply: denialCode(actor, "apply_to_task"),
      chat: denialCode(actor, "chat_about_task"),
      assign: denialCode(actor, "be_assigned"),
    },
  };
}

export type GateMessage = {
  title: string;
  body: string;
  action: { label: string; href: string };
};

/** One message per denial code, so every surface explains the same rule the same way. */
export function gateMessage(code: DenialCode): GateMessage {
  switch (code) {
    case "sign_in_required":
      return {
        title: "Sign in to continue",
        body: "Browsing is open to everyone. Sign in to post a task, apply for work, or message a Poster.",
        action: { label: "Sign in", href: "/login" },
      };
    case "profile_incomplete":
      return {
        title: "Finish your basic profile",
        body: "Before posting or applying, add your name, verify your email, and confirm you are 18 or older.",
        action: { label: "Complete profile", href: "/profile" },
      };
    case "admin_required":
      return {
        title: "Admins only",
        body: "This area is limited to TaskHive Admins.",
        action: { label: "Back to dashboard", href: "/dashboard" },
      };
  }
}
