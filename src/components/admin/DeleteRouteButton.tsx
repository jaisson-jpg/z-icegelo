"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export function DeleteRouteButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Excluir este plano de rota?\n\nOs pedidos gerados por ele serão excluídos, os sacos voltarão ao estoque e a fidelidade será desfeita.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/routes/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.detail || j?.error || "Erro ao excluir");
      }
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível excluir a rota.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleDelete}
      className="p-2.5 rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors disabled:opacity-40"
      title="Excluir rota"
    >
      <Trash2 size={18} />
    </button>
  );
}
