import { describe, expect, it } from "vitest";
import { can, type MarketplaceActor } from "./access";

function actor(overrides: Partial<MarketplaceActor> = {}): MarketplaceActor {
  return { id: "user_1", signedIn: true, name: "Ana Reyes", emailVerified: true, ageAttested: true, isAdmin: false, ...overrides };
}

describe("marketplace access gates", () => {
  it("lets guests browse but requires sign-in for account actions", () => {
    expect(can(null, "browse_tasks")).toEqual({ allowed: true });
    for (const action of ["post_task", "apply_to_task", "chat_about_task", "be_assigned"] as const) {
      expect(can(null, action)).toMatchObject({ allowed: false, code: "sign_in_required" });
    }
  });

  it("requires a name, verified email, and age attestation to post or apply", () => {
    for (const field of [{ name: null }, { emailVerified: false }, { ageAttested: false }]) {
      expect(can(actor(field), "post_task")).toMatchObject({ allowed: false, code: "profile_incomplete" });
      expect(can(actor(field), "apply_to_task")).toMatchObject({ allowed: false, code: "profile_incomplete" });
    }
    expect(can(actor(), "post_task")).toEqual({ allowed: true });
    expect(can(actor(), "apply_to_task")).toEqual({ allowed: true });
  });

  it("allows assignment without an identity review", () => {
    expect(can(actor(), "be_assigned")).toEqual({ allowed: true });
  });

  it("keeps Admin access restricted", () => {
    expect(can(actor(), "admin_panel")).toMatchObject({ allowed: false, code: "admin_required" });
    expect(can(actor({ isAdmin: true }), "admin_panel")).toEqual({ allowed: true });
  });
});
