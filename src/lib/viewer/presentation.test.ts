import { describe, expect, it } from "vitest";
import type { MarketplaceActor } from "@/lib/domain/access";
import { gateMessage, viewerSnapshot } from "./presentation";

function actor(overrides: Partial<MarketplaceActor> = {}): MarketplaceActor {
  return { id: "user_1", signedIn: true, name: "Ana Reyes", emailVerified: true, ageAttested: true, isAdmin: false, ...overrides };
}

describe("viewer snapshot", () => {
  it("shows guest gates", () => {
    const viewer = viewerSnapshot(null);
    expect(viewer.kind).toBe("guest");
    expect(viewer.canPost).toBe(false);
    expect(viewer.canApply).toBe(false);
    expect(viewer.denials.apply).toBe("sign_in_required");
  });

  it("keeps basic profile requirements", () => {
    const viewer = viewerSnapshot(actor({ name: null, ageAttested: false }));
    expect(viewer.kind).toBe("incomplete");
    expect(viewer.missingProfileFields).toEqual(["name", "18+ attestation"]);
    expect(viewer.canApply).toBe(false);
    expect(viewer.canChat).toBe(true);
  });

  it("allows a complete participant to apply and be assigned", () => {
    const viewer = viewerSnapshot(actor());
    expect(viewer.kind).toBe("participant");
    expect(viewer.canApply).toBe(true);
  });

  it("carries the Admin flag through", () => {
    expect(viewerSnapshot(actor({ isAdmin: true })).isAdmin).toBe(true);
  });
});

describe("gate messages", () => {
  it("routes guests to sign in and incomplete accounts to profile", () => {
    expect(gateMessage("sign_in_required").action.href).toBe("/login");
    expect(gateMessage("profile_incomplete").action.href).toBe("/profile");
    expect(gateMessage("admin_required").action.href).toBe("/dashboard");
  });
});
