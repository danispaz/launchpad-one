import { useQuery } from "@tanstack/react-query";
import { aiLogQueryOptions } from "@/lib/admin";
import { classificationLabel } from "@/lib/domain";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS: Record<string, string> = { enviado: "Enviado", bloqueado: "Bloqueado pela política", falha: "Falha" };
const PURPOSE: Record<string, string> = { analise_semantica: "Análise semântica", assistente: "Assistente", teste: "Teste" };

/** What was sent to an AI provider, by whom and when. The text itself is never stored, only which fields left. */
export function AiProcessingHistory() {
  const log = useQuery(aiLogQueryOptions);
  return (
    <section aria-labelledby="ai-history" className="space-y-2 border-t pt-4">
      <h2 id="ai-history" className="text-sm font-semibold">Histórico de processamento e auditoria de envios</h2>
      {log.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : log.isError ? (
        <p role="alert" className="text-sm text-critical">Não foi possível carregar o histórico.</p>
      ) : log.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma informação foi enviada a serviços de IA até agora.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="px-3 py-2 font-medium">Data</th>
                <th scope="col" className="px-3 py-2 font-medium">Finalidade</th>
                <th scope="col" className="px-3 py-2 font-medium">Provedor</th>
                <th scope="col" className="px-3 py-2 font-medium">Nível</th>
                <th scope="col" className="px-3 py-2 font-medium">Campos enviados</th>
                <th scope="col" className="px-3 py-2 font-medium">Itens removidos</th>
                <th scope="col" className="px-3 py-2 font-medium">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {log.data.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap px-3 py-2">{new Date(row.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="px-3 py-2">{PURPOSE[row.purpose] ?? row.purpose}</td>
                  <td className="px-3 py-2">{row.provider}</td>
                  <td className="whitespace-nowrap px-3 py-2">{classificationLabel(row.classification)}</td>
                  <td className="px-3 py-2">{Array.isArray(row.fields) ? row.fields.length : 0} ({row.chars_sent} caracteres)</td>
                  <td className="px-3 py-2">{row.removed_items}</td>
                  <td className="px-3 py-2">{STATUS[row.status] ?? row.status}{row.detail ? ` — ${row.detail}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
