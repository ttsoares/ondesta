"use client";

// design.md "Error handling": the catalog on R2 could not be loaded
export default function CatalogError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-12 text-center">
      <h1 className="text-lg">Catálogo indisponível, tente mais tarde.</h1>
      <button onClick={reset} className="mt-4 min-h-11 rounded-md bg-tinta px-4 py-2 font-cond text-lg font-semibold text-parede">Tentar de novo</button>
    </div>
  );
}
