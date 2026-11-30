import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

/* Guarda os dados do organizador (eventos e financeiro) na nuvem do Netlify.
   Só responde a quem envia o código de sincronização no cabeçalho x-sync-key. */
export default async (req: Request) => {
  const expected = Netlify.env.get("SYNC_KEY");
  if (!expected) return new Response("sync nao configurado", { status: 503 });

  const sent = req.headers.get("x-sync-key") || "";
  if (sent.length !== expected.length || sent !== expected) {
    return new Response("nao autorizado", { status: 401 });
  }

  const store = getStore({ name: "plan7-dados", consistency: "strong" });

  if (req.method === "GET") {
    const doc = await store.get("doc", { type: "json" });
    return Response.json(doc ?? null, { headers: { "cache-control": "no-store" } });
  }

  if (req.method === "PUT") {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response("json invalido", { status: 400 });
    }
    if (!body || !Array.isArray(body.tasks) || typeof body.fin !== "object" || typeof body.updatedAt !== "number") {
      return new Response("formato invalido", { status: 400 });
    }
    // guarda uma cópia anterior para poder voltar atrás se algo der errado
    const prev = await store.get("doc", { type: "json" });
    if (prev) await store.setJSON("doc-anterior", prev);
    await store.setJSON("doc", body);
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  }

  return new Response("metodo nao permitido", { status: 405 });
};

export const config: Config = {
  path: "/api/sync",
  method: ["GET", "PUT"],
};
