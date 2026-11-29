// Shared by the phone route (Task 3) and the item edit route (Task 5). Pure: no imports, unit-tested with node --test.

export const DESCRIPTION_MAX = 2000;

export type ItemInput = { description: unknown; price: unknown };
export type ItemValid = { description: string; price: number };

export function validateItem(input: ItemInput): { ok: true; value: ItemValid } | { ok: false; error: string } {
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (!description) return { ok: false, error: "Descrição obrigatória." };
  if (description.length > DESCRIPTION_MAX)
    return { ok: false, error: `Descrição com no máximo ${DESCRIPTION_MAX} caracteres.` };

  // Multipart sends strings: accept only plain digits ("120"), never "1e3", "12.5", " 7 " or "0x10".
  const price =
    typeof input.price === "number" ? input.price : typeof input.price === "string" && /^\d+$/.test(input.price) ? Number(input.price) : NaN;
  if (!Number.isSafeInteger(price) || price <= 0)
    return { ok: false, error: "Preço deve ser um número inteiro maior que zero." };

  return { ok: true, value: { description, price } };
}
