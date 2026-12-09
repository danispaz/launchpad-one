import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useMe";
import { createHubSaver, loadHub } from "@/lib/hub-store";
import type { Json } from "@/integrations/supabase/types";
import type { JsonObject } from "@/lib/hub-state";
import { decideRecommendation, intelCalc, intelOverview, runAnalysis, type AnalysisRequest, type DecisionRequest } from "@/lib/intel-store";

const TITLE = "Product Launch Hub — Central de Produtos";
const DESCRIPTION = "Portfólio, lançamentos, atividades, riscos e decisões de cada produto em um só lugar.";

export const Route = createFileRoute("/_authenticated/hub")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: HubPage,
});

/** What the hub screens (public/plh-app/app.html) may ask of this page. Everything crosses as text. */
interface HubBridge {
  load: () => Promise<string>;
  baseline: (stateJson: string) => void;
  save: (stateJson: string) => void;
  subscribe: (listener: (statusJson: string) => void) => void;
  route: (hash: string) => void;
  open: (target: string, id: string) => void;
  signOut: () => void;
  /** Portfolio intelligence: read recommendations, run the rule engine, record a decision. */
  intel: (requestJson: string) => Promise<string>;
  /** Pure calculations (potential by status, product profiles); returns JSON text. */
  calc: (op: string, inputJson: string) => string;
}

declare global {
  interface Window {
    __plhBridge?: HubBridge;
  }
}

function HubPage() {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const frame = useRef<HTMLIFrameElement>(null);
  const latestMe = useRef(me);
  useEffect(() => {
    latestMe.current = me;
  }, [me]);
  // Read once: later changes of the address inside the hub must not reload it.
  const [src] = useState(() => `/plh-app/app.html${window.location.hash}`);

  useLayoutEffect(() => {
    const listeners = new Set<(statusJson: string) => void>();
    let saveFailed = false;
    const saver = createHubSaver({
      userId: latestMe.current.userId,
      onStatus: (status) => {
        saveFailed = status.kind === "error";
        listeners.forEach((listener) => listener(JSON.stringify(status)));
      },
    });

    window.__plhBridge = {
      load: async () => {
        const snapshot = await loadHub(latestMe.current);
        saver.setHidden(snapshot.hiddenLinks);
        return JSON.stringify({ state: snapshot.state, perms: snapshot.perms });
      },
      baseline: (stateJson) => saver.baseline(stateJson),
      save: (stateJson) => saver.queue(stateJson),
      subscribe: (listener) => {
        listeners.add(listener);
      },
      route: (hash) => {
        if (hash !== window.location.hash) window.history.replaceState(window.history.state, "", hash || "#/overview");
      },
      open: (target, id) => {
        void saver.flush().then(() => {
          if (target === "admin") void navigate({ to: "/administracao" });
          else if (target === "security") void navigate({ to: "/seguranca" });
          else if (target === "access" && id) void navigate({ to: "/produtos/$id", params: { id } });
        });
      },
      intel: async (requestJson) => {
        const request = JSON.parse(requestJson) as JsonObject;
        const who = latestMe.current;
        try {
          if (request["op"] === "overview") return JSON.stringify(await intelOverview());
          if (request["op"] === "analyze") {
            // Products created on screen must exist in the database before a recommendation points at them.
            await saver.flush();
            const input = request as unknown as Pick<AnalysisRequest, "state" | "editable" | "productIds" | "trigger">;
            return JSON.stringify(await runAnalysis({ ...input, userName: who.nome }));
          }
          if (request["op"] === "decide") {
            const input = request as unknown as Pick<DecisionRequest, "id" | "status" | "reason" | "note" | "converted">;
            if (input.converted) {
              // The opportunity, connection or activity is saved first; the recommendation changes only once it is in the database.
              saveFailed = false;
              await saver.flush();
              if (saveFailed) return JSON.stringify({ ok: false, message: "Não foi possível salvar. A recomendação não foi alterada." });
            }
            return JSON.stringify(await decideRecommendation({ ...input, userId: who.userId, userName: who.nome }));
          }
          return JSON.stringify({ ok: false, message: "Operação desconhecida." });
        } catch (error) {
          return JSON.stringify({ ok: false, status: "falha", error: error instanceof Error ? error.message : "Erro inesperado" });
        }
      },
      calc: (op, inputJson) => JSON.stringify(intelCalc(op, JSON.parse(inputJson) as Json)),
      signOut: () => {
        void saver.flush().then(async () => {
          await queryClient.cancelQueries();
          queryClient.clear();
          await supabase.auth.signOut();
          void navigate({ to: "/auth", replace: true });
        });
      },
    };

    const flush = () => void saver.flush();
    // An address typed or opened by hand reaches the screens inside the frame.
    const followAddress = () => {
      const inner = frame.current?.contentWindow;
      if (inner && window.location.hash && inner.location.hash !== window.location.hash) inner.location.hash = window.location.hash;
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("hashchange", followAddress);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("hashchange", followAddress);
      void saver.flush();
      saver.dispose();
      delete window.__plhBridge;
    };
  }, [navigate, queryClient]);

  return <iframe ref={frame} src={src} title="Product Launch Hub" className="fixed inset-0 h-full w-full border-0 bg-background" />;
}
