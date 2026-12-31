"use client";

import { useState } from "react";
import { Download, MessageCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { downloadBlob } from "@/lib/contract-pdf";
import {
  routePdfBlob,
  routePdfFileName,
  type RoutePdfData,
  type RoutePdfCompany,
} from "@/lib/route-pdf";

export type NoteData = RoutePdfData;

function buildMessage(d: NoteData) {
  const lines: string[] = [];
  lines.push("*Z-ICE GELO — PLANO DE ROTA*");
  lines.push(`*${d.code}*${d.name ? ` — ${d.name}` : ""}`);
  lines.push(`Data: ${new Date(d.date).toLocaleDateString("pt-BR")}`);
  if (d.notes) lines.push(`Obs: ${d.notes}`);
  lines.push("");
  lines.push("*RESUMO*");
  lines.push(`🧊 Total de sacos: *${d.totalSacos}*`);
  for (const s of d.bySize) lines.push(`   • ${s.size}: ${s.qty} sacos`);
  lines.push(`💰 Valor total: *${formatCurrency(d.totalValue)}*`);
  lines.push("");
  lines.push(`*PARADAS (${d.stops.length})*`);
  d.stops.forEach((s, idx) => {
    lines.push("");
    lines.push(`*${idx + 1}) ${s.customerName}*`);
    if (s.customerPhone) lines.push(`📞 ${s.customerPhone}`);
    if (s.address) lines.push(`📍 ${s.address}`);
    for (const i of s.items) {
      const sac = i.quantity * (i.sacosPerUnit || 1);
      lines.push(`• ${i.quantity}x ${i.productName} (${sac} sacos) — ${formatCurrency(i.subtotal)}`);
    }
    lines.push(`   Subtotal: ${formatCurrency(s.totalValue)} · ${s.totalSacos} sacos`);
    if (s.notes) lines.push(`   Obs: ${s.notes}`);
  });
  lines.push("");
  lines.push("_Gerado pelo sistema Z-ice_");
  return lines.join("\n");
}

export function RouteNoteActions({
  data,
  company,
}: {
  data: NoteData;
  company: RoutePdfCompany;
}) {
  const shareAll = () => {
    const msg = buildMessage(data);
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const [downloading, setDownloading] = useState(false);

  const downloadPdf = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const blob = await routePdfBlob(data, company);
      downloadBlob(blob, routePdfFileName(data.code));
    } catch (e) {
      console.error("ERRO PDF ROTA:", e);
      alert("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="print:hidden flex flex-wrap gap-3 justify-end mb-4">
      <button
        type="button"
        onClick={downloadPdf}
        disabled={downloading}
        className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--zice-medium)] to-blue-600 text-white font-bold text-xs uppercase tracking-wider hover:brightness-110 transition-colors disabled:opacity-50"
      >
        <Download size={16} /> {downloading ? "Gerando PDF..." : "Baixar PDF"}
      </button>
      <button
        type="button"
        onClick={shareAll}
        className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl bg-[#25D366] text-white font-bold text-xs uppercase tracking-wider hover:brightness-105 transition-colors"
      >
        <MessageCircle size={16} /> Enviar Rota no WhatsApp
      </button>
    </div>
  );
}

export { buildMessage };
