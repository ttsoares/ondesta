"use client";

import { useActionState } from "react";
import { publishNow, type PublishState } from "./actions";

// Req 14: publish from the page. The result or the error stays visible until the next click.
export function PublishButton({ pending }: { pending: number }) {
  const [state, run, running] = useActionState<PublishState, FormData>(publishNow, {});
  return (
    <form action={run} className="flex flex-col items-end gap-1">
      <button
        disabled={running}
        className="rounded bg-orange-500 px-3 py-1.5 text-sm font-medium text-black transition-colors enabled:hover:bg-red-700 enabled:hover:text-white disabled:opacity-60"
      >
        {running ? "Publicando…" : pending ? `Publicar (${pending})` : "Publicar"}
      </button>
      <p role="status" className={`max-w-md text-right text-sm ${state.error ? "text-red-700" : "text-green-800"}`}>
        {running ? "" : (state.error ?? state.ok ?? "")}
      </p>
    </form>
  );
}
