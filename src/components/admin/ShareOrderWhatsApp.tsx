"use client";

import { MessageCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export type ShareOrderData = {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  address: string | null;
  total: number;
  deliveryFee: number;
  discountAmount: number;
  adminNotes: string | null;
  items: { quantity: number; subtotal: number; productName: string }[];
};

function buildWaTarget(phone: string) {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length < 10) return "";
  return digits.startsWith("55") ? digits : `55${digits}`;
}

function buildMessage(order: ShareOrderData) {
  const itemsTotal = order.items.reduce((a, i) => a + i.subtotal, 0);
  const lines: string[] = [];

  lines.push("*Z-ICE GELO — Gelo em Guaramirim/SC*");
  lines.push(`*PEDIDO #${order.orderNumber}*`);
  lines.push("");
  lines.push(`👤 Cliente: ${order.customerName}`);
  if (order.address) lines.push(`📍 Entrega: ${order.address}`);
  lines.push("");
  lines.push("*Itens do pedido:*");
  for (const i of order.items) {
    lines.push(`• ${i.quantity}x ${i.productName} — ${formatCurrency(i.subtotal)}`);
  }
  lines.push("");
  lines.push(`Subtotal: ${formatCurrency(itemsTotal)}`);
  lines.push(`Entrega: ${formatCurrency(order.deliveryFee || 0)}`);
  if (order.discountAmount > 0) {
    lines.push(`Desconto: -${formatCurrency(order.discountAmount)}`);
  }
  lines.push(`*TOTAL: ${formatCurrency(order.total)}*`);
  if (order.adminNotes) {
    lines.push("");
    lines.push(`📝 Obs: ${order.adminNotes}`);
  }

  return lines.join("\n");
}

export function ShareOrderWhatsApp({ order }: { order: ShareOrderData }) {
  const handleShare = () => {
    const message = buildMessage(order);
    const url = `https://wa.me/${buildWaTarget(order.customerPhone)}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#25D366] hover:brightness-105 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
    >
      <MessageCircle size={16} />
      Compartilhar no WhatsApp
    </button>
  );
}
