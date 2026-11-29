"use client";

import { useActionState, useEffect, useRef } from "react";
import { createHouse, updateHouseDescription, type FormState } from "./actions";

const input = "w-full rounded border border-zinc-400 px-3 py-2";
const button = "rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50";

function Message({ state, okText }: { state: FormState; okText: string }) {
  if (state.error) return <p role="alert" className="text-red-700">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-green-700">{okText}</p>;
  return null;
}

export function CreateHouseForm() {
  const [state, action, pending] = useActionState(createHouse, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        Nome
        <input name="name" required maxLength={100} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        Descrição
        <textarea name="description" rows={3} maxLength={2000} className={input} />
      </label>
      <div className="flex items-center gap-4">
        <button disabled={pending} className={button}>Criar casa</button>
        <Message state={state} okText="Casa criada." />
      </div>
    </form>
  );
}

export function EditDescriptionForm({ id, description }: { id: string; description: string }) {
  const [state, action, pending] = useActionState(updateHouseDescription, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1">
        Descrição
        <textarea name="description" rows={5} maxLength={2000} defaultValue={description} className={input} />
      </label>
      <div className="flex items-center gap-4">
        <button disabled={pending} className={button}>Salvar</button>
        <Message state={state} okText="Descrição salva." />
      </div>
    </form>
  );
}
