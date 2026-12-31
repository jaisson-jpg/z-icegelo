import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { revertOrderEffects } from "@/lib/loyalty";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

function noCache(res: NextResponse) {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.headers.set("Pragma", "no-cache");
  return res;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(["ADMIN"]);
  if (!session) return noCache(NextResponse.json({ error: "Não autorizado" }, { status: 401 }));

  const { id } = await params;

  try {
    const plan = await prisma.routePlan.findUnique({
      where: { id },
      include: {
        stops: {
          orderBy: { position: "asc" },
          include: { items: true },
        },
      },
    });
    if (!plan) return noCache(NextResponse.json({ error: "Rota não encontrada" }, { status: 404 }));
    return noCache(NextResponse.json({ plan }));
  } catch (e) {
    console.error("ERRO ROTA GET:", e);
    return noCache(NextResponse.json({ error: "Erro ao buscar rota" }, { status: 500 }));
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(["ADMIN"]);
  if (!session) return noCache(NextResponse.json({ error: "Não autorizado" }, { status: 401 }));

  const { id } = await params;

  try {
    const plan = await prisma.routePlan.findUnique({
      where: { id },
      include: { stops: true },
    });
    if (!plan) return noCache(NextResponse.json({ error: "Rota não encontrada" }, { status: 404 }));

    const orderIds = plan.stops.map((s) => s.orderId).filter(Boolean) as string[];

    await prisma.$transaction(
      async (tx) => {
        // Reverte os pedidos gerados pela rota (devolve estoque + desfaz fidelidade) e os exclui
        if (orderIds.length > 0) {
          const orders = await tx.order.findMany({
            where: { id: { in: orderIds } },
            include: { items: { include: { product: true } } },
          });
          for (const order of orders) {
            await revertOrderEffects(tx, order);
            await tx.order.delete({ where: { id: order.id } });
          }
        }
        await tx.routePlan.delete({ where: { id } });
      },
      { timeout: 30000, maxWait: 15000 }
    );

    return noCache(NextResponse.json({ ok: true, revertedOrders: orderIds.length }));
  } catch (e) {
    console.error("ERRO ROTA DELETE:", e);
    const detail = e instanceof Error ? e.message : String(e);
    return noCache(
      NextResponse.json({ error: "Erro ao excluir rota", detail }, { status: 500 })
    );
  }
}
