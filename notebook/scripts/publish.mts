// npm run publish — sync every pending change to Cloudflare R2 (design.md "Publish", Req 6).
// The logic lives in lib/publish.ts, shared with the "Publicar" button on the notebook page (Req 14).
import { closeDb } from "../lib/mongodb.ts";
import { maskSecrets, publish } from "../lib/publish.ts";

publish()
  .then((line) => console.log(line))
  .catch((e) => {
    console.error(`Erro na publicação (nada foi perdido, rode de novo): ${maskSecrets(String(e?.message ?? e))}`);
    process.exitCode = 1;
  })
  .finally(closeDb);
