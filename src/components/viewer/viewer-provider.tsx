"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { establishServerSession } from "@/lib/auth/client";
import { getFirebaseClientAuth, isFirebaseClientConfigured } from "@/lib/auth/firebase-client";
import { getSupabaseClient } from "@/lib/supabase-client";
import { viewerSnapshot } from "@/lib/viewer/presentation";
import { verificationStorageBucket } from "@/lib/verification/storage-config";
import { isPreviewSurface, previewKinds, previewViewer, type PreviewKind } from "@/lib/viewer/demo";
import type { ViewerSnapshot } from "@/lib/viewer/presentation";

const storageKey = "taskhive.viewer-preview.v1";

async function removeUnsubmittedVerificationUpload(path: string) {
  await fetch("/api/verification/document", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ path }),
  }).catch(() => null);
}

type ViewerContextValue = {
  viewer: ViewerSnapshot;
  previewKind: PreviewKind | null;
  isPreview: boolean;
  setPreviewKind: (kind: PreviewKind | null) => void;
  startVerification: (file: File) => Promise<boolean | string>;
  submitAppeal: (note: string) => Promise<boolean>;
};

const ViewerContext = createContext<ViewerContextValue | null>(null);

// The preview lives in a tiny external store so the first client render matches
// the server (guest) and then settles on the chosen state without an effect.
let currentPreview: PreviewKind | null = null;
let previewInitialized = false;
const previewListeners = new Set<() => void>();

function readPreview(pathname: string): PreviewKind | null {
  if (typeof window === "undefined") return null;

  if (!isPreviewSurface(pathname, process.env.NODE_ENV)) {
    previewInitialized = true;
    currentPreview = null;
    return null;
  }

  if (!previewInitialized) {
    previewInitialized = true;
    try {
      const candidate =
        new URLSearchParams(window.location.search).get("as") ??
        window.sessionStorage.getItem(storageKey);
      currentPreview = previewKinds.includes(candidate as PreviewKind)
        ? (candidate as PreviewKind)
        : null;
    } catch {
      currentPreview = null;
    }
  }

  return currentPreview;
}

function subscribePreview(listener: () => void) {
  previewListeners.add(listener);
  return () => {
    previewListeners.delete(listener);
  };
}

function writePreview(kind: PreviewKind | null, pathname: string) {
  if (!isPreviewSurface(pathname, process.env.NODE_ENV)) return;
  currentPreview = kind;
  previewInitialized = true;
  try {
    if (kind) window.sessionStorage.setItem(storageKey, kind);
    else window.sessionStorage.removeItem(storageKey);
  } catch {
    // The preview still works for this render when storage is unavailable.
  }
  previewListeners.forEach((listener) => listener());
}

function getServerPreview(): PreviewKind | null {
  return null;
}

/**
 * Supplies the viewer the UI renders. The account viewer comes from the server.
 * Demo identities are confined to the dedicated development preview page and
 * never drive marketplace decisions on ordinary application routes.
 */
export function ViewerProvider({
  children,
  initialViewer,
}: {
  children: ReactNode;
  initialViewer?: ViewerSnapshot;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const getPreview = useCallback(() => readPreview(pathname), [pathname]);
  const previewKind = useSyncExternalStore(
    subscribePreview,
    getPreview,
    getServerPreview,
  );

  const setPreviewKind = useCallback((kind: PreviewKind | null) => {
    writePreview(kind, pathname);
  }, [pathname]);

  const startVerification = useCallback(async (file: File) => {
    if (previewKind) {
      writePreview("pending", pathname);
      return true;
    }

    let unsubmittedPath: string | null = null;
    try {
      const headers = { "content-type": "application/json" };
      const signedResponse = await fetch("/api/verification/document/upload-url", {
        method: "POST",
        headers,
        body: JSON.stringify({ consent: true, contentType: file.type, size: file.size }),
      });
      const signedBody = (await signedResponse.json().catch(() => null)) as {
        data?: { contentType: string; path: string; token: string };
        error?: unknown;
      } | null;
      if (!signedResponse.ok || !signedBody?.data) {
        return typeof signedBody?.error === "string" ? signedBody.error : false;
      }

      const { contentType, path, token } = signedBody.data;
      unsubmittedPath = path;
      const uploadResult = await getSupabaseClient()
        .storage
        .from(verificationStorageBucket)
        .uploadToSignedUrl(path, token, file, { contentType, upsert: false });
      if (uploadResult.error) {
        return "Secure ID upload failed. Choose the image again and retry.";
      }

      const completeResponse = await fetch("/api/verification/document", {
        method: "POST",
        headers,
        body: JSON.stringify({ consent: true, path }),
      });
      const completeBody = (await completeResponse.json().catch(() => null)) as { error?: unknown } | null;
      if (!completeResponse.ok) {
        return typeof completeBody?.error === "string" ? completeBody.error : false;
      }

      unsubmittedPath = null;
      router.refresh();
      return true;
    } catch {
      return false;
    } finally {
      if (unsubmittedPath) await removeUnsubmittedVerificationUpload(unsubmittedPath);
    }
  }, [pathname, previewKind, router]);

  const submitAppeal = useCallback(
    async (note: string) => {
      if (previewKind) {
        writePreview("appealed", pathname);
        return true;
      }

      try {
        const response = await fetch("/api/verification/appeal", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ note }),
        });
        if (!response.ok) return false;
        router.refresh();
        return true;
      } catch {
        return false;
      }
    },
    [pathname, previewKind, router],
  );

  const value = useMemo<ViewerContextValue>(() => {
    return {
      viewer: previewViewer(previewKind, initialViewer ?? viewerSnapshot(null)),
      previewKind,
      isPreview: previewKind !== null,
      setPreviewKind,
      startVerification,
      submitAppeal,
    };
  }, [initialViewer, previewKind, setPreviewKind, startVerification, submitAppeal]);

  return (
    <ViewerContext.Provider value={value}>
      <FirebaseSessionBridge />
      {children}
    </ViewerContext.Provider>
  );
}

function FirebaseSessionBridge() {
  const router = useRouter();

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;

    let synchronizing = false;
    return onAuthStateChanged(getFirebaseClientAuth(), async (user) => {
      if (!user || synchronizing) return;
      synchronizing = true;
      try {
        await establishServerSession(user);
        router.refresh();
      } catch {
        // Login and signup surfaces report actionable errors; passive refresh is best effort.
      } finally {
        synchronizing = false;
      }
    });
  }, [router]);

  return null;
}

export function useViewer(): ViewerContextValue {
  const value = useContext(ViewerContext);
  if (!value) {
    throw new Error("useViewer must be used inside ViewerProvider.");
  }
  return value;
}
