"use client";

export type RoutePdfItem = {
  productName: string;
  sizeName: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  sacosPerUnit: number;
};

export type RoutePdfStop = {
  customerName: string;
  customerPhone: string;
  address: string | null;
  notes: string | null;
  totalSacos: number;
  totalValue: number;
  items: RoutePdfItem[];
};

export type RoutePdfData = {
  code: string;
  name: string | null;
  date: string;
  notes: string | null;
  totalSacos: number;
  totalValue: number;
  bySize: { size: string; qty: number }[];
  stops: RoutePdfStop[];
};

export type RoutePdfCompany = {
  name: string;
  address?: string | null;
  phone?: string | null;
  cnpj?: string | null;
};

type RGB = [number, number, number];

const DARK: RGB = [0, 74, 128];
const MEDIUM: RGB = [0, 160, 227];
const ICE: RGB = [232, 247, 255];
const TEXT: RGB = [26, 38, 51];
const MUTED: RGB = [122, 133, 146];
const LINE: RGB = [200, 210, 220];
const WHITE: RGB = [255, 255, 255];
const GREEN: RGB = [22, 140, 80];

function brl(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
}

function dateStr(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

export function routePdfFileName(code: string) {
  return `nota-logistica-${code.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}.pdf`;
}

/**
 * Gera a Nota de Logística do plano de rota em PDF vetorial (A4),
 * pronta para baixar e mandar para a impressão.
 */
export async function routePdfBlob(data: RoutePdfData, company: RoutePdfCompany): Promise<Blob> {
  const { jsPDF } = await import("jspdf");

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const M = 14;
  const CW = pageW - M * 2;
  const TOP = 16;
  const BOTTOM = pageH - 16;
  let y = TOP;

  const font = (size: number, style: "normal" | "bold" = "normal", color: RGB = TEXT) => {
    pdf.setFont("helvetica", style);
    pdf.setFontSize(size);
    pdf.setTextColor(color[0], color[1], color[2]);
  };
  const fill = (c: RGB) => pdf.setFillColor(c[0], c[1], c[2]);
  const stroke = (c: RGB, w = 0.2) => {
    pdf.setDrawColor(c[0], c[1], c[2]);
    pdf.setLineWidth(w);
  };
  const newPage = () => {
    pdf.addPage();
    y = TOP + 4;
  };
  const ensure = (needed: number) => {
    if (y + needed > BOTTOM) newPage();
  };

  const drawHeader = () => {
    fill(DARK);
    pdf.rect(0, 0, pageW, 22, "F");
    font(17, "bold", WHITE);
    pdf.text((company.name || "Z-ICE GELO").toUpperCase(), M, 14.5);
    font(8, "normal", WHITE);
    let hy = 9;
    if (company.cnpj) {
      pdf.text(`CNPJ ${company.cnpj}`, pageW - M, hy, { align: "right" });
      hy += 4.2;
    }
    if (company.address) {
      pdf.text(company.address, pageW - M, hy, { align: "right" });
      hy += 4.2;
    }
    if (company.phone) {
      pdf.text(`Fone ${company.phone}`, pageW - M, hy, { align: "right" });
    }
    y = 32;
  };

  // Cabeçalho da 1ª página
  drawHeader();

  // Título
  font(14, "bold", DARK);
  pdf.text("NOTA DE LOGÍSTICA", pageW / 2, y, { align: "center" });
  y += 2.4;
  stroke(DARK, 0.6);
  pdf.line(M, y, pageW - M, y);
  y += 7;

  font(10, "bold", TEXT);
  pdf.text(`Rota: ${data.code}`, M, y);
  font(10, "normal", MUTED);
  pdf.text(`Data: ${dateStr(data.date)}`, pageW - M, y, { align: "right" });
  y += 5;
  if (data.name) {
    font(9, "normal", TEXT);
    pdf.text(`Nome: ${data.name}`, M, y);
    y += 5;
  }

  // Cards de resumo
  const cardH = 18;
  const gap = 4;
  const cardW = (CW - gap * 2) / 3;
  const cardTop = y;

  const card = (i: number, label: string, value: string, valueColor: RGB = DARK) => {
    const x = M + i * (cardW + gap);
    fill(ICE);
    pdf.roundedRect(x, cardTop, cardW, cardH, 1.5, 1.5, "F");
    font(6.8, "bold", MUTED);
    pdf.text(label.toUpperCase(), x + 3, cardTop + 5);
    font(12, "bold", valueColor);
    pdf.text(value, x + 3, cardTop + 13);
  };

  card(0, "Total de sacos", String(data.totalSacos));
  card(2, "Valor total", brl(data.totalValue), GREEN);
  // card 1: sacos por tamanho
  {
    const x = M + 1 * (cardW + gap);
    fill(ICE);
    pdf.roundedRect(x, cardTop, cardW, cardH, 1.5, 1.5, "F");
    font(6.8, "bold", MUTED);
    pdf.text("POR TAMANHO", x + 3, cardTop + 5);
    if (data.bySize.length === 0) {
      font(9, "normal", MUTED);
      pdf.text("—", x + 3, cardTop + 13);
    } else {
      let by = cardTop + 10.5;
      data.bySize.slice(0, 2).forEach((s) => {
        font(8.4, "bold", DARK);
        pdf.text(`${s.size}: ${s.qty}`, x + 3, by);
        by += 3.8;
      });
      if (data.bySize.length > 2) {
        font(7, "normal", MUTED);
        pdf.text(`+${data.bySize.length - 2} tamanho(s)`, x + 3, by);
      }
    }
  }
  y = cardTop + cardH + 6;

  if (data.notes) {
    font(8.6, "normal", TEXT);
    const lines = pdf.splitTextToSize(`Observações: ${data.notes}`, CW) as string[];
    lines.forEach((l) => {
      ensure(5);
      pdf.text(l, M, y);
      y += 4.2;
    });
    y += 2;
  }

  // Colunas da tabela de itens
  const colQtd = M + CW * 0.58;
  const colSacos = M + CW * 0.68;
  const colUnit = M + CW * 0.85;
  const colSub = M + CW;

  const drawStopsTitle = () => {
    font(9.5, "bold", DARK);
    pdf.text("PARADAS DA ROTA", M, y);
    y += 4;
    stroke(LINE, 0.3);
    pdf.line(M, y, pageW - M, y);
    y += 4;
  };
  drawStopsTitle();

  data.stops.forEach((stop, idx) => {
    // estimativa de altura do bloco
    const headerH = 16 + (stop.address ? 4 : 0) + (stop.notes ? 4.5 : 0);
    const tableH = 6 + stop.items.length * 5.4 + 5;
    ensure(headerH + tableH + 6);

    // Cabeçalho da parada
    fill(ICE);
    pdf.rect(M, y, CW, 8, "F");
    fill(MEDIUM);
    pdf.rect(M, y, 1.4, 8, "F");
    font(9.5, "bold", DARK);
    const nome = `${idx + 1}. ${stop.customerName}`;
    pdf.text(nome.slice(0, 70), M + 4, y + 5.4);
    font(9, "bold", DARK);
    pdf.text(`${stop.totalSacos} sacos`, pageW - M - 30, y + 5.4, { align: "right" });
    font(9, "bold", GREEN);
    pdf.text(brl(stop.totalValue), pageW - M, y + 5.4, { align: "right" });
    y += 10.5;

    font(8, "normal", MUTED);
    if (stop.customerPhone) {
      pdf.text(`Tel: ${stop.customerPhone}`, M, y);
      y += 4;
    }
    if (stop.address) {
      pdf.text(`Endereço: ${stop.address}`, M, y);
      y += 4;
    }

    // Cabeçalho da tabela
    y += 1;
    stroke(LINE, 0.2);
    pdf.line(M, y, pageW - M, y);
    y += 3.6;
    font(7.2, "bold", MUTED);
    pdf.text("PRODUTO", M, y);
    pdf.text("QTD", colQtd, y, { align: "center" });
    pdf.text("SACOS", colSacos, y, { align: "center" });
    pdf.text("UNIT.", colUnit, y, { align: "right" });
    pdf.text("SUBTOTAL", colSub, y, { align: "right" });
    y += 2.4;
    pdf.line(M, y, pageW - M, y);
    y += 4.2;

    // Itens
    stop.items.forEach((i) => {
      ensure(6);
      const label = i.sizeName ? `${i.productName} (${i.sizeName})` : i.productName;
      font(8.4, "normal", TEXT);
      const prodLines = pdf.splitTextToSize(label.slice(0, 80), CW * 0.52) as string[];
      pdf.text(prodLines[0], M, y);
      font(8.4, "normal", TEXT);
      pdf.text(String(i.quantity), colQtd, y, { align: "center" });
      pdf.text(String(i.quantity * (i.sacosPerUnit || 1)), colSacos, y, { align: "center" });
      pdf.text(brl(i.unitPrice), colUnit, y, { align: "right" });
      font(8.4, "bold", TEXT);
      pdf.text(brl(i.subtotal), colSub, y, { align: "right" });
      y += 5.4;
      stroke(LINE, 0.15);
      pdf.line(M, y - 3.6, pageW - M, y - 3.6);
    });

    if (stop.notes) {
      ensure(5);
      font(7.6, "normal", MUTED);
      pdf.text(`Obs: ${stop.notes}`.slice(0, 120), M, y);
      y += 4.5;
    }
    y += 4;
  });

  // Rodapé em todas as páginas
  const total = pdf.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    pdf.setPage(p);
    fill(DARK);
    pdf.rect(0, pageH - 10, pageW, 10, "F");
    font(7.5, "normal", WHITE);
    pdf.text(`${company.name || "Z-ICE GELO"} - Nota de logística ${data.code}`, M, pageH - 4);
    pdf.text(`Página ${p} de ${total}`, pageW - M, pageH - 4, { align: "right" });
  }

  return pdf.output("blob");
}
