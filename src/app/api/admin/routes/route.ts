import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { generateOrderNumber } from "@/lib/utils";
import { applyLoyaltyToOrder, normalizePhone } from "@/lib/loyalty";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

function noCache(res: NextResponse) {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.headers.set("Pragma", "no-cache");
  return res;
}

function genRouteCode() {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `ROTA-${date}-${rand}`;
}

// Lista os planos de rota salvos
export async function GET() {
  const session = await requireSession(["ADMIN"]);
  if (!session) return noCache(NextResponse.json({ error: "Não autorizado" }, { status: 401 }));

  try {
    const routes = await prisma.routePlan.findMany({
      orderBy: { createdAt: "desc" },
      take: 80,
      include: { stops: { select: { id: true } } },
    });

    return noCache(
      NextResponse.json({
        routes: routes.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          date: r.date,
          status: r.status,
          totalSacos: r.totalSacos,
          totalValue: r.totalValue,
          stopCount: r.stops.length,
          confirmedAt: r.confirmedAt,
          createdAt: r.createdAt,
        })),
      })
    );
  } catch (e) {
    console.error("ERRO ROTAS GET:", e);
    return noCache(NextResponse.json({ error: "Erro ao listar rotas" }, { status: 500 }));
  }
}

type RawItem = {
  productId?: string;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
  sizeName?: string | null;
  sacosPerUnit?: number;
};

type RawStop = {
  userId?: string | null;
  customerName?: string;
  customerPhone?: string;
  businessName?: string | null;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
  items?: RawItem[];
};

// Cria um plano de rota (rascunho ou finalizado com pedidos reais)
export async function POST(req: NextRequest) {
  const session = await requireSession(["ADMIN"]);
  if (!session) return noCache(NextResponse.json({ error: "Não autorizado" }, { status: 401 }));

  try {
    const body = await req.json();
    const { name, date, notes, confirm } = body as {
      name?: string;
      date?: string;
      notes?: string;
      confirm?: boolean;
    };
    const stops: RawStop[] = Array.isArray(body?.stops) ? body.stops : [];

    if (stops.length === 0) {
      return noCache(NextResponse.json({ error: "Adicione pelo menos 1 cliente na rota" }, { status: 400 }));
    }

    // Carrega todos os produtos referenciados de uma vez
    const productIds = Array.from(
      new Set(
        stops.flatMap((s) => (s.items || []).map((i) => i.productId)).filter(Boolean) as string[]
      )
    );
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { stockCategory: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const config = await prisma.siteConfig.findUnique({ where: { id: "main" } });
    const pointsPerReal = config?.pointsPerReal ?? 1;

    // Normaliza paradas/itens e calcula totais
    type NormItem = {
      productId: string | null;
      productName: string;
      sizeName: string | null;
      quantity: number;
      unitPrice: number;
      subtotal: number;
      sacosPerUnit: number;
    };
    type NormStop = {
      userId: string | null;
      customerName: string;
      customerPhone: string;
      businessName: string | null;
      address: string | null;
      city: string | null;
      notes: string | null;
      items: NormItem[];
      totalSacos: number;
      totalValue: number;
      anyAtacado: boolean;
    };

    const normStops: NormStop[] = [];
    let totalSacos = 0;
    let totalValue = 0;

    for (const s of stops) {
      const customerName = (s.customerName || "").trim();
      const rawItems = (s.items || []).filter((i) => i && i.productId);
      if (!customerName || rawItems.length === 0) continue;

      let stopSacos = 0;
      let stopValue = 0;
      let anyAtacado = false;
      const items: NormItem[] = [];

      for (const it of rawItems) {
        const p = it.productId ? productMap.get(it.productId) : null;
        if (!p) continue;
        const qty = Math.max(1, parseInt(String(it.quantity ?? 1), 10) || 1);
        const parsedPrice = parseFloat(String(it.unitPrice ?? p.price ?? 0));
        const unitPrice = isNaN(parsedPrice) ? Number(p.price) || 0 : parsedPrice;
        const sacosPerUnit = p.sacosPerUnit && p.sacosPerUnit > 0 ? p.sacosPerUnit : 1;
        const sizeName = p.stockCategory?.name || it.sizeName || null;
        const subtotal = unitPrice * qty;
        if (p.category === "ATACADO") anyAtacado = true;

        items.push({
          productId: p.id,
          productName: p.name,
          sizeName,
          quantity: qty,
          unitPrice,
          subtotal,
          sacosPerUnit,
        });
        stopSacos += qty * sacosPerUnit;
        stopValue += subtotal;
      }

      if (items.length === 0) continue;

      normStops.push({
        userId: s.userId || null,
        customerName,
        customerPhone: (s.customerPhone || "").trim(),
        businessName: s.businessName || null,
        address: s.address || null,
        city: s.city || null,
        notes: s.notes || null,
        items,
        totalSacos: stopSacos,
        totalValue: stopValue,
        anyAtacado,
      });
      totalSacos += stopSacos;
      totalValue += stopValue;
    }

    if (normStops.length === 0) {
      return noCache(NextResponse.json({ error: "Nenhuma parada válida (cliente + produto)" }, { status: 400 }));
    }

    const code = genRouteCode();
    const plan = await prisma.routePlan.create({
      data: {
        code,
        name: name || null,
        date: date ? new Date(date) : new Date(),
        notes: notes || null,
        status: confirm ? "CONFIRMED" : "DRAFT",
        totalSacos,
        totalValue,
        stopCount: normStops.length,
        ...(confirm ? { confirmedAt: new Date() } : {}),
        stops: {
          create: normStops.map((s, idx) => ({
            userId: s.userId,
            customerName: s.customerName,
            customerPhone: normalizePhone(s.customerPhone) || s.customerPhone,
            businessName: s.businessName,
            address: s.address,
            city: s.city,
            position: idx,
            notes: s.notes,
            totalSacos: s.totalSacos,
            totalValue: s.totalValue,
            items: {
              create: s.items.map((i) => ({
                productId: i.productId,
                productName: i.productName,
                sizeName: i.sizeName,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
                subtotal: i.subtotal,
                sacosPerUnit: i.sacosPerUnit,
              })),
            },
          })),
        },
      },
      include: { stops: { include: { items: true }, orderBy: { position: "asc" } } },
    });

    // Se finalizou: cria um pedido CONFIRMADO por parada (baixa estoque + sacos/pontos)
    const createdOrders: Array<{ stopId: string; orderId: string; orderNumber: string }> = [];
    const orderErrors: string[] = [];

    if (confirm) {
      for (const stop of plan.stops) {
        try {
          const orderItems = stop.items.filter((i) => i.productId);
          if (orderItems.length === 0) continue;

          const category: "ATACADO" | "VAREJO" =
            stop.businessName || normStops[stop.position]?.anyAtacado ? "ATACADO" : "VAREJO";

          let pointsAwarded = 0;
          for (const i of orderItems) {
            const p = i.productId ? productMap.get(i.productId) : null;
            const itemPoints =
              p && (p.pointsEarn || 0) > 0
                ? (p.pointsEarn || 0) * i.quantity
                : Math.floor(i.subtotal * pointsPerReal);
            pointsAwarded += itemPoints;
          }

          const orderNumber = generateOrderNumber();
          const order = await prisma.order.create({
            data: {
              orderNumber,
              userId: stop.userId,
              customerName: stop.customerName,
              customerPhone: normalizePhone(stop.customerPhone) || stop.customerPhone,
              address: stop.address,
              category,
              total: stop.totalValue,
              deliveryFee: 0,
              discountAmount: 0,
              needsInvoice: false,
              status: "CONFIRMED",
              adminNotes: `Plano de Rota ${plan.code}${stop.notes ? ` — ${stop.notes}` : ""}`,
              pointsAwarded,
              confirmedAt: new Date(),
              items: {
                create: orderItems.map((i) => ({
                  productId: i.productId as string,
                  quantity: i.quantity,
                  unitPrice: i.unitPrice,
                  subtotal: i.subtotal,
                })),
              },
            },
            include: {
              items: { include: { product: true } },
              user: { include: { lojista: true } },
            },
          });

          // Baixa estoque
          for (const item of order.items) {
            const sacados = item.quantity * (item.product.sacosPerUnit || 1);
            if (item.product.stockCategoryId) {
              await prisma.stockCategory.update({
                where: { id: item.product.stockCategoryId },
                data: { quantity: { decrement: sacados } },
              });
            } else if (item.product.stock) {
              await prisma.product.update({
                where: { id: item.productId },
                data: { stock: { decrement: sacados } },
              });
            }
          }

          // Fidelidade (sacos para lojista / pontos para cliente)
          await applyLoyaltyToOrder(order);

          await prisma.routePlanStop.update({
            where: { id: stop.id },
            data: { orderId: order.id },
          });

          createdOrders.push({ stopId: stop.id, orderId: order.id, orderNumber });
        } catch (err: any) {
          console.error("ERRO AO CRIAR PEDIDO DA ROTA:", err);
          orderErrors.push(`${stop.customerName}: ${err?.message || "erro"}`);
        }
      }
    }

    return noCache(
      NextResponse.json({
        ok: true,
        id: plan.id,
        code: plan.code,
        status: plan.status,
        totalSacos: plan.totalSacos,
        totalValue: plan.totalValue,
        stopCount: plan.stopCount,
        createdOrders,
        orderErrors,
      })
    );
  } catch (e: any) {
    console.error("ERRO ROTAS POST:", e);
    return noCache(NextResponse.json({ error: e?.message || "Erro ao salvar rota" }, { status: 500 }));
  }
}
