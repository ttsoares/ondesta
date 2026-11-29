"use client";

// design.md "Error handling": the catalog on R2 could not be loaded
export default function CatalogError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-12 text-center">
      <p className="text-lg">Catálogo indisponível, tente mais tarde.</p>
      <button onClick={reset} className="mt-4 rounded border border-zinc-400 px-4 py-2">Tentar de novo</button>
    </div>
  );
}
