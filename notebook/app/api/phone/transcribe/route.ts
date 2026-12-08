import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import { rejectBadToken } from "@/lib/phoneAuth";

const run = promisify(execFile);
const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // ~2 min of AAC; a description takes seconds
// Primes Whisper with the words owners say, so "cento e vinte reais" comes back as "120 reais"
const HINT = "Descrição do item à venda. Preço: 120 reais.";

// Phone records audio, notebook runs whisper.cpp (the phone's offline pt-BR recognizer was too weak)
export async function POST(req: Request) {
  const denied = rejectBadToken(req);
  if (denied) return denied;

  const { WHISPER_BIN, WHISPER_MODEL } = process.env;
  if (!WHISPER_BIN || !WHISPER_MODEL) {
    console.error("WHISPER_BIN / WHISPER_MODEL are not set in .env.local");
    return NextResponse.json({ error: "Voz não configurada no notebook." }, { status: 500 });
  }

  let audio: FormDataEntryValue | null;
  try {
    audio = (await req.formData()).get("audio");
  } catch {
    audio = null;
  }
  if (!(audio instanceof File) || audio.size === 0 || audio.size > MAX_AUDIO_BYTES)
    return NextResponse.json({ error: "Áudio inválido." }, { status: 400 });

  const dir = await mkdtemp(path.join(tmpdir(), "stt-"));
  try {
    const input = path.join(dir, "in"), wav = path.join(dir, "in.wav");
    await writeFile(input, new Uint8Array(await audio.arrayBuffer()));
    // execFile with argument arrays: no shell, the audio is untrusted
    await run("ffmpeg", ["-loglevel", "error", "-i", input, "-ar", "16000", "-ac", "1", wav]);
    // -t 4: the i5-8265U has 4 real cores; 8 threads measured slower
    const { stdout } = await run(
      WHISPER_BIN,
      ["-m", WHISPER_MODEL, "-l", "pt", "-nt", "-np", "-t", "4", "--prompt", HINT, "-f", wav],
      { timeout: 60_000 },
    );
    return NextResponse.json({ text: stdout.replace(/\s+/g, " ").trim() });
  } catch (err) {
    console.error("Transcription failed:", err);
    return NextResponse.json({ error: "Erro ao transcrever no notebook." }, { status: 500 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
