"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { logFiltersFromParams } from "@/src/shared/lib/schemas/logs";
import { logsHref } from "@/src/features/logs/lib/log-links";

/** Moves a Logs page held to a moment onto its filters' own address, which reads up to now.
 *
 * A page reached through the pager names the moment it is read up to, so the
 * refresh after a change made on the page reads up to that moment again. The
 * entries written since, such as the one a purge records, would then wait
 * behind the new-entries notice, when a change the reader made should show
 * the log as it now stands. A change that starts a fresh view calls this once
 * it has worked. A page that names no moment has already been read up to now
 * by the refresh, so it is left where it is.
 *
 * @returns A function that starts the view afresh, on the first page of the same filters.
 */
export function useStartAfresh(): () => void {
  const router = useRouter();
  const searchParams = useSearchParams();

  return function startAfresh() {
    if (!searchParams.has("at")) return;
    router.replace(logsHref(logFiltersFromParams(searchParams)));
  };
}
