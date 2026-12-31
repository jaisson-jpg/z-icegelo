import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import { RouteNoteActions, type NoteData } from "@/components/admin/RouteNoteActions";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RotaNotaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [plan, config] = await Promise.all([
    prisma.routePlan.findUnique({
      where: { id },
      include: {
        stops: { orderBy: { position: "asc" }, include: { items: true } },
      },
    }),
    prisma.siteConfig.findUnique({ where: { id: "main" } }),
  ]);

  if (!plan) notFound();

  // Agrupa sacos por tamanho
  const bySizeMap: Record<string, number> = {};
  for (const s of plan.stops) {
    for (const i of s.items) {
      const key = i.sizeName || "Sem tamanho";
      bySizeMap[key] = (bySizeMap[key] || 0) + i.quantity * (i.sacosPerUnit || 1);
    }
  }
  const bySize = Object.entries(bySizeMap)
    .map(([size, qty]) => ({ size, qty }))
    .sort((a, b) => b.qty - a.qty);

  const noteData: NoteData = {
    code: plan.code,
    name: plan.name,
    date: plan.date.toISOString(),
    notes: plan.notes,
    totalSacos: plan.totalSacos,
    totalValue: plan.totalValue,
    bySize,
    stops: plan.stops.map((s) => ({
      customerName: s.businessName || s.customerName,
      customerPhone: s.customerPhone,
      address: s.address,
      notes: s.notes,
      totalSacos: s.totalSacos,
      totalValue: s.totalValue,
      items: s.items.map((i) => ({
        productName: i.productName,
        sizeName: i.sizeName,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        subtotal: i.subtotal,
        sacosPerUnit: i.sacosPerUnit,
      })),
    })),
  };

  return (
    <>
      <div className="print:hidden mb-4">
        <Link
          href="/admin/rotas"
          className="inline-flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-[var(--zice-medium)]"
        >
          <ArrowLeft size={16} /> Voltar para Planos de Rota
        </Link>
      </div>

      <RouteNoteActions
        data={noteData}
        company={{
          name: config?.companyName || "Z-ICE GELO",
          address: config?.companyAddress || null,
          phone: config?.companyPhone || null,
          cnpj: config?.companyCnpj || null,
        }}
      />

      <div className="route-note max-w-3xl mx-auto bg-white p-6 sm:p-10 my-4 sm:my-8 shadow-lg print:shadow-none print:m-0 print:max-w-none">
        {/* Cabeçalho */}
        <header className="border-b-2 border-[var(--zice-dark)] pb-5 mb-5">
          <div className="flex flex-col sm:flex-row justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[var(--zice-dark)]">
                {config?.companyName || "Z-ice Gelo"}
              </h1>
              <p className="text-sm text-gray-600 mt-1">{config?.companyAddress}</p>
              <p className="text-sm text-gray-600">Tel: {config?.companyPhone}</p>
              {config?.companyCnpj && (
                <p className="text-sm text-gray-600">CNPJ: {config.companyCnpj}</p>
              )}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-lg font-black text-[var(--zice-medium)]">NOTA DE LOGÍSTICA</p>
              <p className="text-sm font-mono font-bold">{plan.code}</p>
              {plan.name && <p className="text-sm text-gray-600">{plan.name}</p>}
              <p className="text-sm text-gray-500">
                Entrega: {new Date(plan.date).toLocaleDateString("pt-BR")}
              </p>
              <p className="text-xs text-gray-400">
                Emitido: {new Date().toLocaleDateString("pt-BR")} · {plan.stops.length} paradas
              </p>
            </div>
          </div>
        </header>

        {/* Resumo */}
        <section className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-[var(--zice-ice)] border border-[var(--zice-100)]">
            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Total de sacos</p>
            <p className="text-2xl font-black text-[var(--zice-dark)]">{plan.totalSacos.toLocaleString("pt-BR")}</p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--zice-ice)] border border-[var(--zice-100)]">
            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Sacos por tamanho</p>
            {bySize.length === 0 ? (
              <p className="text-sm text-gray-400">—</p>
            ) : (
              <div className="mt-0.5">
                {bySize.map((s) => (
                  <p key={s.size} className="text-sm font-bold text-[var(--zice-dark)]">
                    {s.size}: {s.qty.toLocaleString("pt-BR")}
                  </p>
                ))}
              </div>
            )}
          </div>
          <div className="p-3 rounded-xl bg-[var(--zice-ice)] border border-[var(--zice-100)]">
            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Valor total</p>
            <p className="text-2xl font-black text-green-600">{formatCurrency(plan.totalValue)}</p>
          </div>
        </section>

        {plan.notes && (
          <p className="text-sm text-gray-600 mb-4">
            <strong>Observações:</strong> {plan.notes}
          </p>
        )}

        {/* Paradas */}
        <section className="space-y-4">
          <h2 className="font-bold text-sm text-gray-500 uppercase tracking-widest">Paradas da Rota</h2>
          {plan.stops.map((s, idx) => (
            <div key={s.id} className="border rounded-xl p-4 break-inside-avoid">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-[var(--zice-medium)] text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                    {idx + 1}
                  </div>
                  <div>
                    <p className="font-black text-[var(--zice-dark)]">
                      {s.businessName || s.customerName}
                    </p>
                    <p className="text-xs text-gray-500">
                      {s.customerPhone}
                      {s.address ? ` · ${s.address}` : ""}
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-black text-purple-700">{s.totalSacos} sacos</p>
                  <p className="text-xs font-bold text-green-600">{formatCurrency(s.totalValue)}</p>
                </div>
              </div>

              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] text-gray-400 uppercase border-b">
                    <th className="text-left py-1 font-bold">Produto</th>
                    <th className="text-center py-1 font-bold">Qtd</th>
                    <th className="text-center py-1 font-bold">Sacos</th>
                    <th className="text-right py-1 font-bold">Unit.</th>
                    <th className="text-right py-1 font-bold">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {s.items.map((i) => (
                    <tr key={i.id} className="border-b border-gray-100">
                      <td className="py-1">
                        {i.productName}
                        {i.sizeName ? <span className="text-gray-400"> ({i.sizeName})</span> : null}
                      </td>
                      <td className="py-1 text-center">{i.quantity}</td>
                      <td className="py-1 text-center">{i.quantity * (i.sacosPerUnit || 1)}</td>
                      <td className="py-1 text-right">{formatCurrency(i.unitPrice)}</td>
                      <td className="py-1 text-right font-bold">{formatCurrency(i.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {s.notes && <p className="text-xs text-gray-500 mt-2">Obs: {s.notes}</p>}
            </div>
          ))}
        </section>

        <footer className="text-xs text-gray-500 border-t pt-4 mt-6">
          <p>
            Documento de controle logístico interno. {config?.companyName || "Z-ice Gelo"} — {config?.companyAddress}.
          </p>
          <p className="mt-0.5">
            Status: {plan.status === "CONFIRMED" ? "Finalizada (pedidos gerados)" : "Rascunho"}
          </p>
        </footer>
      </div>
    </>
  );
}
