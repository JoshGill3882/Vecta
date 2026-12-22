"use client";

import { useTransition } from "react";

import { removeOldLogsAction } from "@/src/features/logs/actions";
import { useStartAfresh } from "@/src/features/logs/hooks/use-start-afresh";
import { Button } from "@/src/shared/components/ui/button";
import { useServerAction } from "@/src/shared/hooks/use-server-action";

/** Removes the entries older than the retention straight away, rather than at night.
 *
 * Disabled while it runs, so a second press cannot start a second run. Once
 * the entries are removed, the page starts a fresh view.
 */
export function RemoveNowButton() {
  const runAction = useServerAction();
  const startAfresh = useStartAfresh();
  const [pending, startTransition] = useTransition();

  /** Runs the removal and reports how it went. */
  function removeNow() {
    startTransition(async () => {
      const removed = await runAction(removeOldLogsAction(), {
        success: "Old log entries removed",
      });
      if (removed !== null) startAfresh();
    });
  }

  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={removeNow}>
      {pending ? "Removing…" : "Remove now"}
    </Button>
  );
}
