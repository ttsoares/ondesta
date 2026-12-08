import AsyncStorage from "@react-native-async-storage/async-storage";
import { File } from "expo-file-system";

export type Settings = { url: string; token: string };
export type House = { _id: string; name: string };

export const DEFAULT_URL = "http://192.168.12.1:3000"; // notebook's ap0 address under create_ap

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem("settings");
  return raw ? JSON.parse(raw) : { url: DEFAULT_URL, token: "" };
}
export const saveSettings = (s: Settings) => AsyncStorage.setItem("settings", JSON.stringify(s));

export async function loadLastHouse(): Promise<House | null> {
  const raw = await AsyncStorage.getItem("lastHouse");
  return raw ? JSON.parse(raw) : null;
}
export const saveLastHouse = (h: House) => AsyncStorage.setItem("lastHouse", JSON.stringify(h));

// Messages from design.md "Error handling"
export const NOT_FOUND = "Notebook não encontrado";
export const BAD_TOKEN = "Token inválido — verifique as configurações";

async function call(s: Settings, path: string, init: RequestInit = {}, timeoutMs = 5000): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(s.url.replace(/\/+$/, "") + path, {
      ...init,
      headers: { Authorization: `Bearer ${s.token}` },
      signal: abort.signal,
    });
  } catch (e) {
    // keep the low-level reason: "Network request failed" vs a timeout vs a bad photo file need different fixes
    throw new Error(`${NOT_FOUND} (${abort.signal.aborted ? "tempo esgotado" : (e as Error).message})`);
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401) throw new Error(BAD_TOKEN);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `Erro ${res.status} no notebook`);
  }
  return res;
}

export const ping = async (s: Settings) => void (await call(s, "/api/phone/ping"));

export const getHouses = async (s: Settings): Promise<House[]> => (await call(s, "/api/phone/houses")).json();

export async function saveItem(
  s: Settings,
  item: { houseId: string; description: string; price: number; photos: string[] },
) {
  const form = new FormData();
  form.append("houseId", item.houseId);
  form.append("description", item.description);
  form.append("price", String(item.price));
  // Expo's global fetch takes Blob-like parts (expo-file-system File has bytes()), not RN's {uri, name, type}
  item.photos.forEach((uri, n) => form.append(`photo${n}`, new File(uri) as unknown as Blob));
  await call(s, "/api/phone/items", { method: "POST", body: form }, 30_000);
}

// Recorded audio → text, transcribed by Whisper on the notebook (slower CPU work: long timeout)
export async function transcribe(s: Settings, uri: string): Promise<string> {
  const form = new FormData();
  form.append("audio", new File(uri) as unknown as Blob);
  const res = await call(s, "/api/phone/transcribe", { method: "POST", body: form }, 30_000);
  return ((await res.json()).text as string | undefined)?.trim() ?? "";
}
