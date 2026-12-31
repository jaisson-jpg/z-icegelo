import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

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
    await prisma.routePlan.delete({ where: { id } });
    return noCache(NextResponse.json({ ok: true }));
  } catch (e) {
    console.error("ERRO ROTA DELETE:", e);
    return noCache(NextResponse.json({ error: "Erro ao excluir rota" }, { status: 500 }));
  }
}
