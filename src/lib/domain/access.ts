/** Everything the access rules need to know about the person acting. */
export type MarketplaceActor = {
  id: string;
  signedIn: boolean;
  name: string | null;
  emailVerified: boolean;
  ageAttested: boolean;
  isAdmin: boolean;
};

export type MarketplaceAction =
  | "browse_tasks"
  | "post_task"
  | "apply_to_task"
  | "chat_about_task"
  | "view_private_account"
  | "be_assigned"
  | "admin_panel";

export type DenialCode =
  | "sign_in_required"
  | "profile_incomplete"
  | "admin_required";

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; code: DenialCode; reason: string };

const ALLOWED: AccessDecision = { allowed: true };

function deny(code: DenialCode, reason: string): AccessDecision {
  return { allowed: false, code, reason };
}

export function can(
  actor: MarketplaceActor | null,
  action: MarketplaceAction,
): AccessDecision {
  if (action === "browse_tasks") return ALLOWED;

  if (!actor?.signedIn) {
    return deny("sign_in_required", "Sign in to take part in the marketplace.");
  }

  if (action === "admin_panel" && !actor.isAdmin) return deny("admin_required", "Admin access is required.");

  if (action === "post_task" || action === "apply_to_task") {
    const missing = missingBasicProfileFields(actor);
    if (missing.length > 0) {
      return deny(
        "profile_incomplete",
        `Complete your basic profile first: ${missing.join(", ")}.`,
      );
    }
  }

  return ALLOWED;
}

/** The basic-profile requirements a participant has not met yet, in product order. */
export function missingBasicProfileFields(actor: MarketplaceActor): string[] {
  const missing: string[] = [];
  if (!actor.name?.trim()) missing.push("name");
  if (!actor.emailVerified) missing.push("verified email");
  if (!actor.ageAttested) missing.push("18+ attestation");
  return missing;
}
