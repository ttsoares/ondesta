import { redirect } from "next/navigation";

// v1.1: search lives in the gallery (?q=); old /busca links keep working
export default async function SearchPage({ searchParams }: PageProps<"/busca">) {
  const q = (await searchParams).q;
  const query = typeof q === "string" ? q.trim() : "";
  redirect(query ? `/?q=${encodeURIComponent(query)}` : "/");
}
