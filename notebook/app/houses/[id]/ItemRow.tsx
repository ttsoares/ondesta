"use client";

import Image from "next/image";
import { useActionState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { deleteItem, updateItem } from "../../actions";

export type ItemView = { id: string; description: string; price: number; status: string; photos: string[]; pending: boolean; category: string | null; categoryBy: "ai" | "owner" | null };

const STATUS: Record<string, string> = { draft: "rascunho", published: "publicado" };
const input = "w-full rounded border border-zinc-400 px-3 py-2";

export function ItemRow({ item }: { item: ItemView }) {
  const [saved, save, saving] = useActionState(updateItem, {});
  const [deleted, remove, deleting] = useActionState(deleteItem, {});
  const error = saved.error ?? deleted.error;

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row">
      <div className="flex shrink-0 gap-2">
        {item.photos.map((f, i) => (
          <a key={f} href={`/photos/${f}`} target="_blank" rel="noreferrer">
            {/* unoptimized: local route on the notebook, nothing to resize at request time */}
            <Image src={`/photos/${f}`} alt={`Foto ${i + 1} de ${item.description}`} width={96} height={128} unoptimized className="h-32 w-24 rounded object-cover" />
          </a>
        ))}
      </div>
      <form action={save} className="flex flex-1 flex-col gap-2">
        <input type="hidden" name="id" value={item.id} />
        <p className="text-sm text-zinc-600">
          {STATUS[item.status] ?? item.status}
          {item.pending && item.status === "published" ? " · alteração pendente" : ""}
        </p>
        <label className="flex flex-col gap-1">
          Descrição
          <textarea name="description" rows={2} maxLength={2000} required defaultValue={item.description} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          Preço (R$)
          <input name="price" inputMode="numeric" pattern="[0-9]+" required defaultValue={item.price} className="w-40 rounded border border-zinc-400 px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1">
          Categoria{item.categoryBy === "ai" ? " (sugerida pela IA)" : item.category === null ? " (definida ao publicar)" : ""}
          {/* "" = keep it to the AI; picking one makes it the owner's, never changed by the AI (Req 11.6) */}
          <select name="category" defaultValue={item.categoryBy === "owner" ? (item.category ?? "") : ""} className="w-60 rounded border border-zinc-400 px-3 py-2">
            <option value="">{item.category && item.categoryBy !== "owner" ? `${item.category} (IA)` : "A IA escolhe ao publicar"}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={saving} className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50">Salvar</button>
          <button
            formAction={remove}
            formNoValidate
            disabled={deleting}
            onClick={(e) => {
              if (!confirm(`Excluir "${item.description}"?`)) e.preventDefault(); // Req 4.8
            }}
            className="rounded border border-red-700 px-4 py-2 text-red-700 disabled:opacity-50"
          >
            Excluir
          </button>
          {error ? <p role="alert" className="text-red-700">{error}</p> : saved.ok ? <p role="status" className="text-green-700">Salvo.</p> : null}
        </div>
      </form>
    </li>
  );
}
