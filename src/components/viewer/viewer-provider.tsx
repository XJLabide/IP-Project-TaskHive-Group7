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
import { onAuthStateChanged, reload } from "firebase/auth";
import { establishServerSession } from "@/lib/auth/client";
import { getFirebaseClientAuth, isFirebaseClientConfigured } from "@/lib/auth/firebase-client";
import { viewerSnapshot } from "@/lib/viewer/presentation";
import { isPreviewSurface, previewKinds, previewViewer, type PreviewKind } from "@/lib/viewer/demo";
import type { ViewerSnapshot } from "@/lib/viewer/presentation";

const storageKey = "taskhive.viewer-preview.v1";

type ViewerContextValue = {
  viewer: ViewerSnapshot;
  previewKind: PreviewKind | null;
  isPreview: boolean;
  setPreviewKind: (kind: PreviewKind | null) => void;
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

  const value = useMemo<ViewerContextValue>(() => {
    return {
      viewer: previewViewer(previewKind, initialViewer ?? viewerSnapshot(null)),
      previewKind,
      isPreview: previewKind !== null,
      setPreviewKind,
    };
  }, [initialViewer, previewKind, setPreviewKind]);

  return (
    <ViewerContext.Provider value={value}>
      <FirebaseSessionBridge emailVerified={initialViewer?.emailVerified ?? false} />
      {children}
    </ViewerContext.Provider>
  );
}

function FirebaseSessionBridge({ emailVerified }: { emailVerified: boolean }) {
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

  useEffect(() => {
    if (emailVerified || !isFirebaseClientConfigured()) return;

    const auth = getFirebaseClientAuth();
    let checking = false;
    let active = true;

    async function checkVerification() {
      const user = auth.currentUser;
      if (!user || checking || document.visibilityState !== "visible") return;

      checking = true;
      try {
        await reload(user);
        if (!active || auth.currentUser !== user || !user.emailVerified) return;
        await establishServerSession(user);
        if (active) router.refresh();
      } catch {
        // A later check can retry if Firebase or the session endpoint is unavailable.
      } finally {
        checking = false;
      }
    }

    window.addEventListener("focus", checkVerification);
    document.addEventListener("visibilitychange", checkVerification);
    const interval = window.setInterval(checkVerification, 30_000);

    return () => {
      active = false;
      window.removeEventListener("focus", checkVerification);
      document.removeEventListener("visibilitychange", checkVerification);
      window.clearInterval(interval);
    };
  }, [emailVerified, router]);

  return null;
}

export function useViewer(): ViewerContextValue {
  const value = useContext(ViewerContext);
  if (!value) {
    throw new Error("useViewer must be used inside ViewerProvider.");
  }
  return value;
}
