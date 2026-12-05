import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadActorMock, listPublicTasksMock } = vi.hoisted(() => ({
  loadActorMock: vi.fn(),
  listPublicTasksMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  problemWithCode: (error: string, status = 400) => Response.json({ error }, { status }),
  requireCapability: vi.fn(),
}));
vi.mock("@/lib/auth/actor", () => ({ loadActorFromHeaders: loadActorMock }));
vi.mock("@/lib/tasks/discovery-service", () => ({ listPublicTasks: listPublicTasksMock }));
vi.mock("@/lib/tasks/service", () => ({ createTask: vi.fn() }));

import { GET } from "./route";

const request = () => GET(new Request("https://taskhive.example/api/tasks?pageSize=5"));

const emptyList = {
  tasks: [],
  searchArea: { origin: null, label: "Anywhere in the Philippines", radiusKm: null },
  pagination: { total: 0, page: 1, pageSize: 5, totalPages: 0 },
};

describe("GET /api/tasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listPublicTasksMock.mockResolvedValue(emptyList);
  });

  it("serves guests a short public cache so the CDN can answer repeat views", async () => {
    loadActorMock.mockResolvedValue(null);

    const response = await request();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=30, stale-while-revalidate=60");
    expect(listPublicTasksMock).toHaveBeenCalledWith(expect.anything(), null);
  });

  it("keeps signed-in discovery private because the saved area personalizes it", async () => {
    loadActorMock.mockResolvedValue({ id: "user-1" });

    const response = await request();

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(listPublicTasksMock).toHaveBeenCalledWith(expect.anything(), "user-1");
    expect(loadActorMock).toHaveBeenCalledWith(expect.any(Headers), { checkRevoked: false });
  });
});
