// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/applications",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

vi.mock("@/components/viewer/viewer-provider", () => ({
  useViewer: () => ({
    viewer: {
      signedIn: true,
      displayName: "Ana Reyes",
      canPost: false,
      isAdmin: false,
    },
    isPreview: false,
    previewKind: null,
    setPreviewKind: vi.fn(),
  }),
}));

vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) =>
    createElement("main", null, children),
}));

import { ApplicationTracker } from "./application-tracker";

const base = {
  taskerId: "user_1",
  taskerName: "Ana Reyes",
  approvable: true,
  blockedReason: null,
};

const applications = [
  {
    ...base,
    id: "application_plants",
    kind: "bid",
    taskId: "task_plants",
    taskTitle: "Water the plants",
    taskStatus: "open",
    status: "submitted",
    amountCents: 28000,
    message: "I live nearby and can water them both days.",
    estimatedTime: "10 minutes per visit",
    createdAt: "2026-10-26T08:10:00.000Z",
  },
  {
    ...base,
    id: "application_groceries",
    kind: "bid",
    taskId: "task_groceries",
    taskTitle: "Deliver groceries",
    taskStatus: "assigned",
    status: "accepted",
    amountCents: 43000,
    message: "I can deliver before 5 PM.",
    estimatedTime: "1 hour",
    createdAt: "2026-10-25T09:00:00.000Z",
  },
  {
    ...base,
    id: "application_storage",
    kind: "request",
    taskId: "task_storage",
    taskTitle: "Store the moving boxes",
    taskStatus: "open",
    status: "withdrawn",
    amountCents: null,
    message: null,
    estimatedTime: null,
    createdAt: "2026-10-24T11:00:00.000Z",
  },
  {
    ...base,
    id: "application_sink",
    kind: "bid",
    taskId: "task_sink",
    taskTitle: "Fix the kitchen sink",
    taskStatus: "open",
    status: "rejected",
    amountCents: 15000,
    message: "Available this weekend.",
    estimatedTime: null,
    createdAt: "2026-10-23T10:00:00.000Z",
  },
];

let container: HTMLDivElement;
let root: Root;

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => (status >= 400 ? { error: "Could not load applications." } : { data }),
  };
}

function stubApplications(data: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse(data, status));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function buttons() {
  return [...container.querySelectorAll("button")];
}

function buttonWithText(label: string) {
  return buttons().find((button) => button.textContent?.trim() === label);
}

async function click(element: Element | undefined) {
  if (!element) throw new Error("Expected an element to click.");
  await act(async () => {
    (element as HTMLElement).click();
    await Promise.resolve();
  });
}

async function mount() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(createElement(ApplicationTracker));
  });
  await act(async () => Promise.resolve());
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

afterEach(async () => {
  if (root) await act(async () => root.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

describe("application tracker", () => {
  it("lists every application with status, amount, and summary counts", async () => {
    stubApplications(applications);

    await mount();

    expect(container.textContent).toContain("My applications");
    expect(container.textContent).toContain("1 applied · 1 selected · 2 closed");
    expect(container.textContent).toContain("Water the plants");
    expect(container.textContent).toContain("PHP 280.00");
    expect(container.textContent).toContain("Waiting for the Poster to decide.");
    expect(container.textContent).toContain("You were selected");
    expect(container.textContent).toContain("You withdrew this application.");
    expect(container.textContent).toContain("The Poster chose another Tasker.");
    expect(container.querySelector('a[href="/tasks/task_plants"]')).not.toBeNull();
  });

  it("filters by status and reports an empty filter", async () => {
    stubApplications(applications);

    await mount();

    const closedChip = buttonWithText("Closed2");
    expect(closedChip?.getAttribute("aria-pressed")).toBe("false");
    await click(closedChip);

    expect(buttonWithText("Closed2")?.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Store the moving boxes");
    expect(container.textContent).toContain("Fix the kitchen sink");
    expect(container.textContent).not.toContain("Water the plants");

    await click(buttonWithText("Selected1"));
    expect(container.textContent).not.toContain("Fix the kitchen sink");
    expect(container.textContent).toContain("Deliver groceries");
  });

  it("shows a submitted application as not selected once the Poster hires someone else", async () => {
    stubApplications([
      {
        ...base,
        id: "application_taken",
        kind: "bid",
        taskId: "task_taken",
        taskTitle: "Deliver groceries to Pasig",
        taskStatus: "pending_payment",
        status: "submitted",
        amountCents: 43000,
        message: "I can deliver before 5 PM.",
        estimatedTime: "1 hour",
        createdAt: "2026-10-25T09:00:00.000Z",
      },
    ]);

    await mount();

    expect(container.textContent).toContain("Not selected");
    expect(container.textContent).toContain("The Poster chose another Tasker.");
    expect(container.textContent).not.toContain("Waiting for the Poster to decide.");
    expect(container.textContent).toContain("1 closed");
    expect(buttonWithText("Withdraw")).toBeUndefined();
  });

  it("shows the empty state when the Tasker has not applied yet", async () => {
    stubApplications([]);

    await mount();

    expect(container.textContent).toContain("No applications yet");
    expect(container.querySelector('a[href="/tasks"]')).not.toBeNull();
  });

  it("offers a retry when the applications request fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse(applications));
    vi.stubGlobal("fetch", fetchMock);

    await mount();

    expect(container.textContent).toContain("Could not load applications");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await click(buttonWithText("Try again"));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Water the plants");
  });

  it("confirms a withdrawal and updates the row", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(applications))
      .mockResolvedValueOnce(jsonResponse({ status: "withdrawn" }));
    vi.stubGlobal("fetch", fetchMock);

    await mount();

    await click(buttonWithText("Withdraw"));
    expect(document.body.textContent).toContain("Withdraw this application?");

    await click(buttonWithText("Withdraw application"));

    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/applications/application_plants",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(container.textContent).toContain("Application withdrawn.");
    expect(container.textContent).not.toContain("Waiting for the Poster to decide.");
  });
});
