import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, submitReviewMock, revalidatePathMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  submitReviewMock: vi.fn(),
  revalidatePathMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/completion/service", () => ({ submitReview: submitReviewMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const request = (body: unknown = {}) =>
  POST(
    new Request("https://example.test/api/tasks/task_1/reviews", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

describe("POST /api/tasks/[id]/reviews", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "poster_1" } }, response: null });
  });

  it("submits a review with a truncated rating", async () => {
    submitReviewMock.mockResolvedValue({ ok: true, reviewId: "review_1" });

    const response = await request({ rating: 4.9, comment: "Great work" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { ok: true, reviewId: "review_1" } });
    expect(submitReviewMock).toHaveBeenCalledWith({
      reviewerId: "poster_1",
      taskId: "task_1",
      rating: 4,
      comment: "Great work",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/reviews");
  });

  it("maps an invalid rating to 400", async () => {
    submitReviewMock.mockResolvedValue({
      ok: false,
      code: "invalid_rating",
      reason: "Choose a rating from 1 to 5.",
    });

    expect((await request({ rating: 0 })).status).toBe(400);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rejects guests before reviewing", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request({ rating: 5 })).toBe(authResponse);
    expect(submitReviewMock).not.toHaveBeenCalled();
  });
});
