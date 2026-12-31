"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search, Store, UserCheck, Plus, Minus, X, Trash2, MapPin, Phone,
  Save, Rocket, Snowflake, TrendingUp, ChevronDown, ChevronUp, AlertCircle, CheckCircle2, Package,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  isLojista: boolean;
  businessName: string | null;
  cnpj: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
};

type Product = {
  id: string;
  name: string;
  price: number;
  lojaPrice: number | null;
  category: string;
  sacosPerUnit: number;
  stock: number;
  stockCategoryName: string | null;
};

type StopItem = {
  productId: string;
  productName: string;
  sizeName: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  sacosPerUnit: number;
};

type Stop = {
  tempId: string;
  userId: string | null;
  customerName: string;
  customerPhone: string;
  businessName: string | null;
  address: string;
  city: string;
  isLojista: boolean;
  notes: string;
  expanded: boolean;
  items: StopItem[];
};

function priceFor(p: Product, isLojista: boolean) {
  if (isLojista && p.lojaPrice && Number(p.lojaPrice) > 0) return Number(p.lojaPrice);
  return Number(p.price) || 0;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function RoutePlanBuilder() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCfg, setLoadingCfg] = useState(true);

  const [planName, setPlanName] = useState("");
  const [planDate, setPlanDate] = useState(new Date().toISOString().slice(0, 10));
  const [planNotes, setPlanNotes] = useState("");

  const [stops, setStops] = useState<Stop[]>([]);
  const [clientSearch, setClientSearch] = useState("");
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/orders/manual/config");
        if (res.ok) {
          const data = await res.json();
          setUsers(data.users || []);
          setProducts(data.products || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingCfg(false);
      }
    })();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const usedIds = new Set(stops.map((s) => s.userId).filter(Boolean));
    let list = users.filter((u) => !usedIds.has(u.id));
    list.sort((a, b) => {
      if (a.isLojista && !b.isLojista) return -1;
      if (!a.isLojista && b.isLojista) return 1;
      return (a.businessName || a.name).localeCompare(b.businessName || b.name);
    });
    if (!q) return list.slice(0, 60);
    return list.filter(
      (u) =>
        (u.name || "").toLowerCase().includes(q) ||
        (u.phone || "").includes(q) ||
        (u.businessName || "").toLowerCase().includes(q) ||
        (u.cnpj || "").includes(q)
    );
  }, [users, clientSearch, stops]);

  // ===== Totais gerais =====
  const totals = useMemo(() => {
    let sacos = 0;
    let value = 0;
    const bySize: Record<string, number> = {};
    for (const s of stops) {
      for (const i of s.items) {
        const sac = i.quantity * (i.sacosPerUnit || 1);
        sacos += sac;
        value += i.subtotal;
        const key = i.sizeName || "Sem tamanho";
        bySize[key] = (bySize[key] || 0) + sac;
      }
    }
    return { sacos, value, bySize };
  }, [stops]);

  const addStop = (u: User) => {
    const address = u.isLojista
      ? [u.address, u.city, u.state].filter(Boolean).join(", ")
      : [u.address, u.city, u.state].filter(Boolean).join(", ");
    setStops((curr) => [
      ...curr,
      {
        tempId: uid(),
        userId: u.id,
        customerName: u.businessName || u.name,
        customerPhone: u.phone || "",
        businessName: u.isLojista ? u.businessName : null,
        address,
        city: u.city || "",
        isLojista: u.isLojista,
        notes: "",
        expanded: true,
        items: [],
      },
    ]);
    setClientSearch("");
    setShowClientDropdown(false);
  };

  const removeStop = (tempId: string) =>
    setStops((curr) => curr.filter((s) => s.tempId !== tempId));

  const updateStop = (tempId: string, patch: Partial<Stop>) =>
    setStops((curr) => curr.map((s) => (s.tempId === tempId ? { ...s, ...patch } : s)));

  const addProductToStop = (tempId: string, p: Product) => {
    setStops((curr) =>
      curr.map((s) => {
        if (s.tempId !== tempId) return s;
        const preco = priceFor(p, s.isLojista);
        const existing = s.items.find((i) => i.productId === p.id);
        if (existing) {
          return {
            ...s,
            items: s.items.map((i) =>
              i.productId === p.id
                ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.unitPrice }
                : i
            ),
          };
        }
        return {
          ...s,
          items: [
            ...s.items,
            {
              productId: p.id,
              productName: p.name,
              sizeName: p.stockCategoryName || null,
              quantity: 1,
              unitPrice: preco,
              subtotal: preco,
              sacosPerUnit: p.sacosPerUnit || 1,
            },
          ],
        };
      })
    );
  };

  const changeQty = (tempId: string, productId: string, delta: number) =>
    setStops((curr) =>
      curr.map((s) =>
        s.tempId === tempId
          ? {
              ...s,
              items: s.items.map((i) =>
                i.productId === productId
                  ? { ...i, quantity: Math.max(1, i.quantity + delta), subtotal: Math.max(1, i.quantity + delta) * i.unitPrice }
                  : i
              ),
            }
          : s
      )
    );

  const setQty = (tempId: string, productId: string, qty: number) =>
    setStops((curr) =>
      curr.map((s) =>
        s.tempId === tempId
          ? {
              ...s,
              items: s.items.map((i) =>
                i.productId === productId
                  ? { ...i, quantity: Math.max(1, qty), subtotal: Math.max(1, qty) * i.unitPrice }
                  : i
              ),
            }
          : s
      )
    );

  const setPrice = (tempId: string, productId: string, priceStr: string) => {
    const price = parseFloat(priceStr.replace(",", "."));
    if (isNaN(price)) return;
    setStops((curr) =>
      curr.map((s) =>
        s.tempId === tempId
          ? {
              ...s,
              items: s.items.map((i) =>
                i.productId === productId ? { ...i, unitPrice: price, subtotal: i.quantity * price } : i
              ),
            }
          : s
      )
    );
  };

  const removeItem = (tempId: string, productId: string) =>
    setStops((curr) =>
      curr.map((s) =>
        s.tempId === tempId ? { ...s, items: s.items.filter((i) => i.productId !== productId) } : s
      )
    );

  const stopSacos = (s: Stop) => s.items.reduce((a, i) => a + i.quantity * (i.sacosPerUnit || 1), 0);
  const stopValue = (s: Stop) => s.items.reduce((a, i) => a + i.subtotal, 0);

  const handleSave = async (confirm: boolean) => {
    if (stops.length === 0) {
      setToast({ type: "err", text: "Adicione pelo menos 1 cliente na rota." });
      return;
    }
    const validStops = stops.filter((s) => s.items.length > 0);
    if (validStops.length === 0) {
      setToast({ type: "err", text: "Adicione produtos em pelo menos 1 cliente." });
      return;
    }

    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: planName || null,
          date: planDate || undefined,
          notes: planNotes || null,
          confirm,
          stops: validStops.map((s) => ({
            userId: s.userId,
            customerName: s.customerName,
            customerPhone: s.customerPhone,
            businessName: s.businessName,
            address: s.address,
            city: s.city,
            notes: s.notes,
            items: s.items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              sizeName: i.sizeName,
            })),
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Erro ao salvar rota");

      setToast({
        type: "ok",
        text: confirm
          ? `Rota ${data.code} finalizada! ${data.createdOrders?.length || 0} pedido(s) criado(s) e confirmado(s).`
          : `Rota ${data.code} salva como rascunho.`,
      });
      setTimeout(() => router.push("/admin/rotas"), 1600);
    } catch (e: any) {
      setToast({ type: "err", text: e?.message || "Erro ao salvar rota." });
    } finally {
      setSaving(false);
    }
  };

  if (loadingCfg) {
    return (
      <div className="py-20 text-center text-gray-400 font-semibold">Carregando clientes e produtos...</div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div
          className={`p-4 rounded-2xl border-2 font-bold text-sm flex items-start gap-3 ${
            toast.type === "ok"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {toast.type === "ok" ? (
            <CheckCircle2 size={20} className="flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
          )}
          <p>{toast.text}</p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* COLUNA ESQUERDA */}
        <div className="xl:col-span-8 space-y-5">
          {/* Dados do plano */}
          <div className="bg-white p-5 rounded-3xl border shadow-sm">
            <h3 className="font-black text-sm uppercase tracking-widest text-gray-500 mb-3">Dados do Plano de Rota</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-1">
                <label className="text-[10px] font-bold uppercase text-gray-400 tracking-widest">Nome da rota</label>
                <input
                  className="input-field mt-1"
                  placeholder="Ex: Rota Tarde — Centro"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-gray-400 tracking-widest">Data de entrega</label>
                <input
                  type="date"
                  className="input-field mt-1"
                  value={planDate}
                  onChange={(e) => setPlanDate(e.target.value)}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-gray-400 tracking-widest">Observações</label>
                <input
                  className="input-field mt-1"
                  placeholder="Motorista, veículo, etc."
                  value={planNotes}
                  onChange={(e) => setPlanNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Passo 1 — Adicionar clientes */}
          <div className="bg-gradient-to-br from-blue-50/40 to-white p-5 rounded-3xl border border-blue-100">
            <h3 className="font-black text-sm uppercase tracking-widest text-gray-500 mb-3 flex items-center gap-2">
              <MapPin size={16} className="text-blue-600" />
              Passo 1 — Adicionar clientes / lojistas à rota
            </h3>
            <div className="relative">
              <div className="flex items-center bg-white border-2 border-blue-200 rounded-2xl px-4 focus-within:ring-2 focus-within:ring-blue-300 focus-within:border-blue-500">
                <Search size={18} className="text-gray-400 mr-3 flex-shrink-0" />
                <input
                  className="w-full py-3 bg-transparent outline-none text-sm font-semibold placeholder:text-gray-400"
                  placeholder="🔍 Buscar lojista/cliente por nome, telefone, empresa ou CNPJ..."
                  value={clientSearch}
                  onChange={(e) => {
                    setClientSearch(e.target.value);
                    setShowClientDropdown(true);
                  }}
                  onFocus={() => setShowClientDropdown(true)}
                  onBlur={() => setTimeout(() => setShowClientDropdown(false), 150)}
                />
              </div>
              {showClientDropdown && (
                <div className="absolute z-20 mt-2 bg-white w-full rounded-2xl border-2 shadow-xl max-h-72 overflow-y-auto">
                  {filteredUsers.length === 0 ? (
                    <div className="p-5 text-center text-sm text-gray-400">Nenhum cliente encontrado.</div>
                  ) : (
                    filteredUsers.map((u) => (
                      <button
                        type="button"
                        key={u.id}
                        onMouseDown={() => addStop(u)}
                        className="w-full px-4 py-3 text-left border-b hover:bg-blue-50 transition-colors flex items-center gap-3"
                      >
                        <div className={`p-2 rounded-xl flex-shrink-0 ${u.isLojista ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-600"}`}>
                          {u.isLojista ? <Store size={18} /> : <UserCheck size={18} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-black text-sm truncate">{u.businessName || u.name}</p>
                          <p className="text-xs text-gray-500 font-semibold truncate">
                            📞 {u.phone || "(sem telefone)"}
                            {u.city ? ` · 📍 ${u.city}` : ""}
                          </p>
                        </div>
                        <Plus size={18} className="text-blue-500 flex-shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Passo 2 — Paradas */}
          <div className="space-y-4">
            {stops.length === 0 ? (
              <div className="text-center py-14 bg-white rounded-3xl border border-dashed">
                <div className="text-4xl mb-3">🗺️</div>
                <p className="text-gray-500 font-bold">Nenhum cliente na rota ainda</p>
                <p className="text-xs text-gray-400 mt-1">Use a busca acima para adicionar clientes.</p>
              </div>
            ) : (
              stops.map((s, idx) => (
                <StopCard
                  key={s.tempId}
                  index={idx + 1}
                  stop={s}
                  products={products}
                  onToggle={() => updateStop(s.tempId, { expanded: !s.expanded })}
                  onRemove={() => removeStop(s.tempId)}
                  onAddProduct={(p) => addProductToStop(s.tempId, p)}
                  onChangeQty={(pid, d) => changeQty(s.tempId, pid, d)}
                  onSetQty={(pid, q) => setQty(s.tempId, pid, q)}
                  onSetPrice={(pid, v) => setPrice(s.tempId, pid, v)}
                  onRemoveItem={(pid) => removeItem(s.tempId, pid)}
                  onNotes={(v) => updateStop(s.tempId, { notes: v })}
                  sacos={stopSacos(s)}
                  value={stopValue(s)}
                />
              ))
            )}
          </div>
        </div>

        {/* COLUNA DIREITA — TOTAIS */}
        <div className="xl:col-span-4">
          <div className="bg-white p-5 rounded-3xl border shadow-sm xl:sticky xl:top-4 space-y-4">
            <h3 className="font-black text-sm uppercase tracking-widest text-gray-500 flex items-center gap-2">
              <TrendingUp size={16} className="text-orange-500" />
              Totais da Rota
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-100">
                <p className="text-[10px] font-black uppercase text-blue-500 tracking-wider">Paradas</p>
                <p className="text-2xl font-black text-blue-700">{stops.length}</p>
              </div>
              <div className="p-3 rounded-2xl bg-purple-50 border border-purple-100">
                <p className="text-[10px] font-black uppercase text-purple-500 tracking-wider">Total de sacos</p>
                <p className="text-2xl font-black text-purple-700">{totals.sacos.toLocaleString("pt-BR")}</p>
              </div>
            </div>

            {/* Por tamanho */}
            <div className="p-4 rounded-2xl bg-[var(--zice-50)] border border-[var(--zice-100)]">
              <p className="text-[10px] font-black uppercase text-gray-500 tracking-wider mb-2 flex items-center gap-1.5">
                <Snowflake size={13} className="text-sky-500" /> Sacos por tamanho
              </p>
              {Object.keys(totals.bySize).length === 0 ? (
                <p className="text-xs text-gray-400 font-semibold">— adicione produtos —</p>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(totals.bySize)
                    .sort((a, b) => b[1] - a[1])
                    .map(([size, qty]) => (
                      <div key={size} className="flex justify-between items-center text-sm">
                        <span className="font-bold text-gray-700">❄️ {size}</span>
                        <span className="font-black text-sky-700">{qty.toLocaleString("pt-BR")} sacos</span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="flex justify-between items-end pt-2 border-t-2 border-dashed">
              <span className="text-sm font-black uppercase tracking-wider text-gray-700">Valor total</span>
              <span className="text-3xl font-black text-green-600">{formatCurrency(totals.value)}</span>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="w-full py-3.5 px-5 rounded-2xl font-black text-sm uppercase bg-white border-2 border-[var(--zice-medium)] text-[var(--zice-medium)] hover:bg-[var(--zice-50)] transition-all disabled:opacity-40 flex items-center justify-center gap-2"
              >
                <Save size={18} /> Salvar rascunho
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="w-full py-3.5 px-5 rounded-2xl font-black text-sm uppercase bg-gradient-to-r from-green-600 via-[var(--zice-medium)] to-blue-600 text-white hover:brightness-110 shadow-lg transition-all disabled:opacity-40 flex items-center justify-center gap-2"
              >
                <Rocket size={18} /> Finalizar e criar pedidos
              </button>
              <p className="text-[11px] text-center text-gray-500 font-semibold">
                Finalizar cria 1 pedido confirmado por cliente, baixando o estoque e contando os sacos de fidelidade.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Card de uma parada (cliente) da rota
// ============================================================
function StopCard({
  index, stop, products, onToggle, onRemove, onAddProduct, onChangeQty, onSetQty, onSetPrice,
  onRemoveItem, onNotes, sacos, value,
}: {
  index: number;
  stop: Stop;
  products: Product[];
  onToggle: () => void;
  onRemove: () => void;
  onAddProduct: (p: Product) => void;
  onChangeQty: (pid: string, delta: number) => void;
  onSetQty: (pid: string, qty: number) => void;
  onSetPrice: (pid: string, v: string) => void;
  onRemoveItem: (pid: string) => void;
  onNotes: (v: string) => void;
  sacos: number;
  value: number;
}) {
  const [productSearch, setProductSearch] = useState("");

  const filtered = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    let list = products.slice().sort((a, b) => {
      if (a.category === "ATACADO" && b.category !== "ATACADO") return -1;
      if (a.category !== "ATACADO" && b.category === "ATACADO") return 1;
      return a.name.localeCompare(b.name);
    });
    if (!q) return list.slice(0, 24);
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.stockCategoryName || "").toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  return (
    <div className="bg-white rounded-3xl border shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-4 flex items-center gap-3 bg-gradient-to-r from-[var(--zice-50)] to-white">
        <div className="w-9 h-9 rounded-2xl bg-[var(--zice-medium)] text-white flex items-center justify-center font-black flex-shrink-0">
          {index}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-black text-[var(--zice-dark)] truncate">{stop.customerName}</p>
            {stop.isLojista && (
              <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 uppercase border border-purple-200">
                🏪 LOJISTA
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 font-semibold truncate flex items-center gap-2">
            <span className="flex items-center gap-1"><Phone size={11} /> {stop.customerPhone || "(sem telefone)"}</span>
            {stop.city && <span>· 📍 {stop.city}</span>}
          </p>
        </div>
        <div className="hidden sm:flex flex-col items-end mr-1">
          <span className="text-lg font-black text-purple-700">{sacos.toLocaleString("pt-BR")} <span className="text-xs">sacos</span></span>
          <span className="text-xs font-bold text-green-600">{formatCurrency(value)}</span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 transition-colors flex-shrink-0"
        >
          {stop.expanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="p-2 rounded-xl text-gray-300 hover:bg-red-50 hover:text-red-500 transition-colors flex-shrink-0"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {/* Resumo mobile (sempre visível) */}
      <div className="sm:hidden px-4 pb-2 flex justify-between text-xs font-bold">
        <span className="text-purple-700">{sacos.toLocaleString("pt-BR")} sacos</span>
        <span className="text-green-600">{formatCurrency(value)}</span>
      </div>

      {stop.expanded && (
        <div className="p-4 border-t space-y-4">
          {/* Busca de produtos */}
          <div>
            <div className="flex items-center bg-white border-2 border-green-200 rounded-2xl px-4 mb-2 focus-within:ring-2 focus-within:ring-green-300 focus-within:border-green-500">
              <Search size={16} className="text-gray-400 mr-3 flex-shrink-0" />
              <input
                className="w-full py-2.5 bg-transparent outline-none text-sm font-semibold placeholder:text-gray-400"
                placeholder="🔍 Adicionar produto..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {filtered.map((p) => {
                const preco = priceFor(p, stop.isLojista);
                const noCarrinho = stop.items.find((i) => i.productId === p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => onAddProduct(p)}
                    className="text-left p-2.5 bg-white border-2 border-gray-100 rounded-2xl hover:border-green-400 hover:bg-green-50 transition-all flex items-center gap-2"
                  >
                    <div className={`p-2 rounded-xl flex-shrink-0 ${p.category === "ATACADO" ? "bg-purple-50 text-purple-600" : "bg-sky-50 text-sky-600"}`}>
                      <Package size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-[var(--zice-dark)] truncate">{p.name}</p>
                      <div className="flex items-center gap-1 flex-wrap mt-0.5">
                        {p.stockCategoryName && (
                          <span className="text-[9px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">❄️ {p.stockCategoryName}</span>
                        )}
                        {(p.sacosPerUnit || 1) > 1 && (
                          <span className="text-[9px] font-bold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">{p.sacosPerUnit} sacos</span>
                        )}
                        {noCarrinho && (
                          <span className="text-[9px] font-black bg-green-500 text-white rounded-full px-1.5 py-0.5">✓ x{noCarrinho.quantity}</span>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-black text-green-700 flex-shrink-0">{formatCurrency(preco)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Itens adicionados */}
          {stop.items.length === 0 ? (
            <p className="text-xs text-center text-gray-400 py-3 font-semibold">
              Nenhum produto adicionado a este cliente.
            </p>
          ) : (
            <div className="space-y-2">
              {stop.items.map((i) => (
                <div key={i.productId} className="p-3 bg-gray-50 rounded-2xl border flex items-center gap-2 flex-wrap">
                  <div className="flex-1 min-w-[140px]">
                    <p className="text-sm font-black text-[var(--zice-dark)] truncate">{i.productName}</p>
                    <p className="text-[10px] text-gray-500 font-semibold">
                      {i.sizeName ? `❄️ ${i.sizeName} · ` : ""}
                      {i.sacosPerUnit > 1 ? `${i.sacosPerUnit} sacos/kit · ` : ""}
                      {i.quantity * (i.sacosPerUnit || 1)} sacos
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-white rounded-xl border py-0.5 px-1">
                    <button type="button" onClick={() => onChangeQty(i.productId, -1)}
                      className="w-7 h-7 rounded-lg text-gray-600 hover:bg-red-50 hover:text-red-600 flex items-center justify-center"><Minus size={13} /></button>
                    <input
                      type="number"
                      className="w-12 text-center text-sm font-black bg-transparent outline-none py-1"
                      value={i.quantity}
                      onChange={(e) => onSetQty(i.productId, parseInt(e.target.value) || 1)}
                    />
                    <button type="button" onClick={() => onChangeQty(i.productId, +1)}
                      className="w-7 h-7 rounded-lg text-gray-600 hover:bg-green-50 hover:text-green-600 flex items-center justify-center"><Plus size={13} /></button>
                  </div>
                  <div className="w-24">
                    <label className="text-[9px] font-bold text-gray-400 block uppercase">Preço</label>
                    <input
                      type="number"
                      step="0.01"
                      value={i.unitPrice.toFixed(2)}
                      onChange={(e) => onSetPrice(i.productId, e.target.value)}
                      className="w-full text-right text-sm font-black bg-white border rounded-xl px-2 py-1 outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                  <div className="w-20 text-right">
                    <p className="text-[9px] font-bold text-gray-400 uppercase">Subtotal</p>
                    <p className="text-sm font-black text-blue-700">{formatCurrency(i.subtotal)}</p>
                  </div>
                  <button type="button" onClick={() => onRemoveItem(i.productId)}
                    className="p-1.5 rounded-lg text-gray-300 hover:bg-red-50 hover:text-red-500 transition-colors">
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Observações da parada */}
          <input
            className="input-field text-sm"
            placeholder="Observação da entrega (opcional) — ex: entregar no fundo, falar com João"
            value={stop.notes}
            onChange={(e) => onNotes(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
