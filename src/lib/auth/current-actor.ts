import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { getAuthContext } from "./session";

/** Share one verified account snapshot across layouts, pages, and guards in this render. */
export const loadCurrentAuthContext = cache(async () => getAuthContext(await headers()));

export async function loadCurrentActor() {
  return (await loadCurrentAuthContext())?.actor ?? null;
}
