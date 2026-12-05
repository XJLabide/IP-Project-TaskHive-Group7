import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock } = vi.hoisted(() => ({ requireUserMock: vi.fn() }));

vi.mock("@/lib/api/response", () => ({ requireUser: requireUserMock }));

import { POST } from "./route";

const fetchMock = vi.fn();

const request = (body: unknown) =>
  POST(
    new Request("https://example.test/api/locations/search", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

const photonFeature = {
  geometry: { coordinates: [123.8854, 10.3157] },
  properties: {
    street: "Osmeña Blvd",
    city: "Cebu City",
    state: "Cebu",
    postcode: "6000",
    country: "Philippines",
  },
};

describe("POST /api/locations/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "user_1" } }, response: null });
    vi.stubEnv("PHOTON_URL", "https://photon.test");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("requires search text", async () => {
    const response = await request({ query: "  " });

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("skips the upstream for very short queries", async () => {
    const response = await request({ query: "Ceb" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ suggestions: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps Photon features into suggestions restricted to the Philippines", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ features: [photonFeature] }, { status: 200 }),
    );

    const response = await request({ query: "Osmeña Boulevard" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      suggestions: [
        {
          id: "0",
          label: "Osmeña Blvd, Cebu City, Cebu, 6000, Philippines",
          longitude: 123.8854,
          latitude: 10.3157,
        },
      ],
    });

    const [url] = fetchMock.mock.calls[0] as [URL];
    expect(url.searchParams.get("countrycode")).toBe("PH");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  it("maps an upstream failure to 502", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "down" }, { status: 503 }));

    expect((await request({ query: "Osmeña Boulevard" })).status).toBe(502);
  });

  it("rejects guests before searching", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request({ query: "Osmeña Boulevard" })).toBe(authResponse);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
