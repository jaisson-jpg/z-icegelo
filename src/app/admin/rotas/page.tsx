import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import { DeleteRouteButton } from "@/components/admin/DeleteRouteButton";
import { Plus, FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RotasPage() {
  const routes = await prisma.routePlan.findMany({
    orderBy: { createdAt: "desc" },
    take: 80,
    include: { stops: { select: { id: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--zice-dark)]">🗺️ Planos de Rota</h1>
          <p className="text-gray-500">
            Monte rotas, some sacos por tamanho e gere a nota de logística para enviar no WhatsApp.
          </p>
        </div>
        <Link
          href="/admin/rotas/nova"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-black text-sm uppercase bg-gradient-to-r from-[var(--zice-medium)] to-blue-600 text-white hover:brightness-110 shadow-lg transition-all"
        >
          <Plus size={18} /> Nova Rota
        </Link>
      </div>

      {routes.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed">
          <div className="text-5xl mb-4">🚚</div>
          <p className="text-gray-500 font-bold">Nenhum plano de rota criado ainda.</p>
          <p className="text-xs text-gray-400 mt-1">Clique em “Nova Rota” para começar.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {routes.map((r) => (
            <div key={r.id} className="bg-white rounded-3xl border shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono font-black text-[var(--zice-dark)]">{r.code}</p>
                  <p className="text-sm text-gray-500 font-semibold truncate">{r.name || "Sem nome"}</p>
                  <p className="text-[11px] text-gray-400 font-semibold mt-0.5">
                    {new Date(r.date).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider whitespace-nowrap ${
                    r.status === "CONFIRMED"
                      ? "bg-green-100 text-green-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {r.status === "CONFIRMED" ? "Finalizada" : "Rascunho"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-2xl bg-blue-50">
                  <p className="text-[9px] font-black uppercase text-blue-500">Paradas</p>
                  <p className="text-lg font-black text-blue-700">{r.stops.length}</p>
                </div>
                <div className="p-2 rounded-2xl bg-purple-50">
                  <p className="text-[9px] font-black uppercase text-purple-500">Sacos</p>
                  <p className="text-lg font-black text-purple-700">{r.totalSacos.toLocaleString("pt-BR")}</p>
                </div>
                <div className="p-2 rounded-2xl bg-green-50">
                  <p className="text-[9px] font-black uppercase text-green-500">Valor</p>
                  <p className="text-sm font-black text-green-700">{formatCurrency(r.totalValue)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-auto">
                <Link
                  href={`/admin/rotas/${r.id}/nota`}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--zice-50)] text-[var(--zice-medium)] font-bold text-xs uppercase tracking-wider hover:bg-[var(--zice-100)] transition-colors"
                >
                  <FileText size={15} /> Ver Nota
                </Link>
                <DeleteRouteButton id={r.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
