import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RoutePlanBuilder } from "@/components/admin/RoutePlanBuilder";

export const dynamic = "force-dynamic";

export default function NovaRotaPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/rotas"
          className="p-2.5 rounded-xl bg-white border text-gray-500 hover:text-[var(--zice-medium)] hover:border-[var(--zice-medium)] transition-colors"
        >
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-[var(--zice-dark)]">🗺️ Novo Plano de Rota</h1>
          <p className="text-gray-500">
            Selecione os clientes, adicione sacos e valores. O sistema soma o total de sacos por tamanho.
          </p>
        </div>
      </div>
      <RoutePlanBuilder />
    </div>
  );
}
