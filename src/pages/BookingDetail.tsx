import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ArrowLeft, Calendar, DollarSign, MapPin, Package,
  Check, X, ShoppingCart, Store, Navigation, CheckCircle2,
  Plus, Trash2, RefreshCw, Clock, Send, Copy
} from "lucide-react";
import TrackingMap, { PARTNER_STORES, type PartnerStore, type TrackingPhase } from "@/components/TrackingMap";
import BookingChat from "@/components/BookingChat";
import InvoiceSummary from "@/components/InvoiceSummary";
import PaymentConfirmation from "@/components/PaymentConfirmation";
import RatingModal from "@/components/RatingModal";

/* ── Types ───────────────────────────────────────────────── */

interface ShoppingItem {
  id: string;
  booking_id: string;
  name: string;
  price: number;
  status: string;
  created_at: string;
}

interface BookingData {
  id: string;
  client_id: string;
  professional_id: string;
  description: string;
  preferred_date: string | null;
  status: string;
  estimated_hours: number | null;
  provider_lat: number | null;
  provider_lng: number | null;
  provider_location_updated_at: string | null;
  created_at: string;
  address: string | null;
  cep: string | null;
  address_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
}

/* ── Price Suggestion ────────────────────────────────────── */

const PRICE_SUGGESTIONS: Record<string, { min: number; max: number }> = {
  "Limpeza": { min: 40, max: 60 },
  "Elétrica": { min: 80, max: 120 },
  "Eletricista": { min: 80, max: 120 },
  "Hidráulica": { min: 70, max: 110 },
  "Encanador": { min: 70, max: 110 },
  "Pintura": { min: 50, max: 90 },
  "Pintor": { min: 50, max: 90 },
  "Jardinagem": { min: 35, max: 55 },
  "Montagem": { min: 60, max: 100 },
  "Marcenaria": { min: 90, max: 150 },
  "Faxina": { min: 40, max: 60 },
  "Manutenção": { min: 60, max: 100 },
};

const PriceSuggestion = ({ skills }: { skills: string[] | null }) => {
  if (!skills || skills.length === 0) return null;
  const matches = skills
    .map((s) => {
      const key = Object.keys(PRICE_SUGGESTIONS).find(
        (k) => k.toLowerCase() === s.toLowerCase()
      );
      return key ? { skill: s, ...PRICE_SUGGESTIONS[key] } : null;
    })
    .filter(Boolean) as { skill: string; min: number; max: number }[];

  if (matches.length === 0) return null;

  return (
    <div className="rounded-lg border bg-surface p-4 space-y-2">
      <p className="text-sm font-medium text-foreground flex items-center gap-2">
        <DollarSign size={14} /> Sugestão de Preço por Hora
      </p>
      <div className="space-y-1">
        {matches.map((m) => (
          <p key={m.skill} className="text-sm text-muted-foreground">
            {m.skill}: <span className="font-medium text-foreground">R$ {m.min} – R$ {m.max}</span>
          </p>
        ))}
      </div>
    </div>
  );
};

/* ── Tracking Steps UI ───────────────────────────────────── */

const TRACKING_STEPS = [
  { key: "store" as const, label: "Na Loja", icon: Store },
  { key: "onway" as const, label: "A caminho", icon: Navigation },
  { key: "arrived" as const, label: "No local", icon: MapPin },
];

const phaseToStepKey = (phase: TrackingPhase): "store" | "onway" | "arrived" => {
  if (phase === "to_store" || phase === "at_store") return "store";
  if (phase === "to_client") return "onway";
  if (phase === "arrived") return "arrived";
  return "store";
};

/* ── Main Page ───────────────────────────────────────────── */

const BookingDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [booking, setBooking] = useState<BookingData | null>(null);
  const [otherName, setOtherName] = useState("");
  const [_otherProfile, setOtherProfile] = useState<{ skills?: string[] | null; hourly_rate?: number | null; avatar_url?: string | null } | null>(null);
  const [professionalRate, setProfessionalRate] = useState(0);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);

  // For pro: add items
  const [newItemName, setNewItemName] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [estimatedHours, setEstimatedHours] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");

  // Payment & rating flow
  const [showPayment, setShowPayment] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);

  // Tracking
  const [selectedStore, setSelectedStore] = useState<PartnerStore | null>(null);
  const [trackingPhase, setTrackingPhase] = useState<TrackingPhase>("idle");
  const [isSimulatingRoute, setIsSimulatingRoute] = useState(false);

  const isPro = profile?.user_role === "profissional";
  const isClient = profile?.user_role === "cliente";

  const fetchAll = useCallback(async () => {
    if (!id || !user) return;

    try {
      const { data: b, error: bError } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (bError || !b) {
        console.error("Pedido não encontrado ou erro:", bError);
        navigate("/dashboard");
        return;
      }

      setBooking(b as unknown as BookingData);
      setEstimatedHours(b.estimated_hours?.toString() || "");

      // Busca o perfil do profissional relacionado ao pedido de forma segura
      const { data: professionalProfile } = await supabase
        .from("profiles")
        .select("hourly_rate")
        .eq("user_id", b.professional_id)
        .maybeSingle();

      const dbRate = professionalProfile?.hourly_rate ?? 0;
      setProfessionalRate(dbRate);

      if (isPro) {
        setHourlyRate(dbRate ? dbRate.toString() : "");
      }

      // Descobre o ID da outra ponta (se eu sou cliente, busca pro. Se sou pro, busca cliente)
      const otherId = b.client_id === user.id ? b.professional_id : b.client_id;
      const { data: p } = await supabase
        .from("profiles")
        .select("full_name, skills, hourly_rate, avatar_url")
        .eq("user_id", otherId)
        .maybeSingle();
        
      if (p) {
        setOtherName(p.full_name || "Usuário");
        setOtherProfile(p as any);
      }

      // Carrega os itens adicionais da lista
      const { data: itemsData } = await supabase
        .from("shopping_list_items")
        .select("*")
        .eq("booking_id", id)
        .order("created_at", { ascending: true });
      setItems((itemsData as ShoppingItem[]) ?? []);

      // Verifica se o cliente já enviou uma avaliação anterior
      const { data: reviewData } = await supabase
        .from("reviews")
        .select("id")
        .eq("booking_id", id)
        .eq("reviewer_id", user.id)
        .maybeSingle();
      setHasReviewed(!!reviewData);

    } catch (err) {
      console.error("Erro crítico no fluxo fetchAll de detalhes:", err);
    } finally {
      setLoading(false);
    }
  }, [id, user, isPro, navigate]);

  useEffect(() => {
    fetchAll();

    // Inscrição em tempo real blindada para monitorar mudanças nos materiais ou status do pedido
    const channel = supabase
      .channel(`booking-detail-channel-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shopping_list_items" }, () => {
        fetchAll();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "bookings" }, () => {
        fetchAll();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, fetchAll]);

  /* ── Actions ─────────────────────────────────────────── */

  const updateProviderLocation = useCallback(async (lat: number, lng: number) => {
    if (!id) return;
    await supabase
      .from("bookings")
      .update({
        provider_lat: lat,
        provider_lng: lng,
        provider_location_updated_at: new Date().toISOString(),
      })
      .eq("id", id);
  }, [id]);

  const addItem = async () => {
    if (!newItemName.trim() || !id) return;
    const { error } = await supabase.from("shopping_list_items").insert({
      booking_id: id,
      name: newItemName.trim(),
      price: parseFloat(newItemPrice) || 0,
    });
    if (error) toast.error("Erro ao adicionar item");
    else {
      setNewItemName("");
      setNewItemPrice("");
      toast.success("Item adicionado!");
      fetchAll();
    }
  };

  const removeItem = async (itemId: string) => {
    await supabase.from("shopping_list_items").delete().eq("id", itemId);
    toast.success("Item removido");
    fetchAll();
  };

  const updateItemStatus = async (itemId: string, status: string) => {
    await supabase.from("shopping_list_items").update({ status }).eq("id", itemId);
    toast.success(status === "aceito" ? "Item aceito!" : "Item recusado");
    fetchAll();
  };

  const saveEstimatedHours = async () => {
    if (!id) return;
    await supabase.from("bookings").update({ estimated_hours: parseFloat(estimatedHours) || null }).eq("id", id);
    toast.success("Horas estimadas salvas");
    fetchAll();
  };

  const saveHourlyRate = async () => {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ hourly_rate: parseFloat(hourlyRate) || null })
      .eq("user_id", user.id);
    if (error) {
      toast.error("Erro ao salvar preço por hora");
      return;
    }
    toast.success("Preço por hora salvo");
    fetchAll();
  };

  const sendProposal = async () => {
    if (!id || !user) return;
    const rate = parseFloat(hourlyRate);
    const hrs = parseFloat(estimatedHours);
    if (!rate || rate <= 0) {
      toast.error("Defina o preço por hora antes de enviar a proposta");
      return;
    }
    if (!hrs || hrs <= 0) {
      toast.error("Defina as horas estimadas antes de enviar a proposta");
      return;
    }

    await supabase.from("profiles").update({ hourly_rate: rate }).eq("user_id", user.id);
    const { error } = await supabase.from("bookings").update({
      estimated_hours: hrs,
      status: "proposto" as any,
    }).eq("id", id);

    if (error) toast.error("Erro ao enviar proposta");
    else {
      toast.success("Proposta enviada ao cliente!");
      fetchAll();
    }
  };

  const approveProposal = async () => {
    if (!id) return;
    const { error } = await supabase.from("bookings").update({ status: "aceito" }).eq("id", id);
    if (error) toast.error("Erro ao aprovar orçamento");
    else {
      toast.success("Orçamento aprovado! Serviço liberado.");
      fetchAll();
    }
  };

  const rejectProposal = async () => {
    if (!id) return;
    const { error } = await supabase.from("bookings").update({ status: "recusado" }).eq("id", id);
    if (error) toast.error("Erro ao recusar orçamento");
    else {
      toast.success("Orçamento recusado.");
      fetchAll();
    }
  };

  const startWork = async () => {
    if (!id) return;
    const { error } = await supabase.from("bookings").update({ status: "em_andamento" as any }).eq("id", id);
    if (error) toast.error("Erro ao iniciar serviço");
    else {
      toast.success("Serviço iniciado!");
      fetchAll();
    }
  };

  const handleSelectStore = (store: PartnerStore) => {
    setSelectedStore(store);
    setTrackingPhase("to_store");
    updateProviderLocation(-23.4985, -46.8322); // Simulação partindo da base da faculdade Mackenzie Tamboré
    toast.success(`Rota traçada para ${store.name}`);
  };

  const handleLeaveStore = () => {
    if (!selectedStore) return;
    setTrackingPhase("to_client");
    updateProviderLocation(selectedStore.lat, selectedStore.lng);
    toast.success("A caminho do cliente!");
  };

  const startTrackingSimulation = async () => {
    if (!isPro) return;
    setTrackingPhase("to_client");
    setIsSimulatingRoute(true);
    await updateProviderLocation(-23.4985, -46.8322);
  };

  useEffect(() => {
    if (!isPro || !isSimulatingRoute || trackingPhase !== "to_client") return;

    const MACKENZIE = { lat: -23.4985, lng: -46.8322 };
    const clientDest = booking?.address
      ? (() => {
          let hash = 0;
          for (let i = 0; i < booking.address.length; i++) {
            hash = ((hash << 5) - hash + booking.address.charCodeAt(i)) | 0;
          }
          return {
            lat: MACKENZIE.lat + ((hash % 100) / 100) * 0.015 - 0.0075,
            lng: MACKENZIE.lng + (((hash >> 8) % 100) / 100) * 0.015 - 0.0075,
          };
        })()
      : { lat: -23.5120, lng: -46.8400 };

    const origin = selectedStore || MACKENZIE;
    const totalSteps = 50;
    const points: [number, number][] = [];
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      points.push([
        origin.lat + (clientDest.lat - origin.lat) * t,
        origin.lng + (clientDest.lng - origin.lng) * t,
      ]);
    }

    let idx = 0;
    const interval = setInterval(() => {
      idx++;
      if (idx >= points.length) {
        setIsSimulatingRoute(false);
        setTrackingPhase("arrived");
        clearInterval(interval);
        return;
      }
      updateProviderLocation(points[idx][0], points[idx][1]);
    }, 200);

    return () => clearInterval(interval);
  }, [isPro, isSimulatingRoute, trackingPhase, booking?.address, selectedStore, updateProviderLocation]);

  const finalizeService = async () => {
    if (!id) return;
    setShowPayment(true);
  };

  const onPaymentComplete = async () => {
    if (!id) return;
    await supabase.from("bookings").update({ status: "concluido" }).eq("id", id);
    setShowPayment(false);
    toast.success("Serviço finalizado!");
    fetchAll();
    if (isClient) {
      setTimeout(() => setShowRating(true), 500);
    }
  };

  const rebook = async () => {
    if (!booking || !user) return;
    const { error } = await supabase.from("bookings").insert({
      client_id: booking.client_id,
      professional_id: booking.professional_id,
      description: booking.description,
    });
    if (error) toast.error("Erro ao recriar pedido");
    else {
      toast.success("Novo pedido criado com sucesso!");
      navigate("/dashboard");
    }
  };

  /* ── Calculations ───────────────────────────────────── */

  const acceptedItems = items.filter((i) => i.status === "aceito");
  const isProposalPhase = booking?.status === "pendente" || booking?.status === "proposto";
  const billableItems = isProposalPhase ? items : acceptedItems;
  const itemsTotal = billableItems.reduce((sum, i) => sum + i.price, 0);
  const proRate = professionalRate;
  const hours = parseFloat(estimatedHours) || 0;
  const laborTotal = proRate * hours;
  const subtotal = itemsTotal + laborTotal;
  const platformFee = subtotal * 0.10;
  const grandTotal = subtotal + platformFee;

  const hasItemsToBuy = acceptedItems.length > 0;

  const professionalPosition: [number, number] | null =
    booking?.provider_lat != null && booking?.provider_lng != null
      ? [booking.provider_lat, booking.provider_lng]
      : null;

  const trackingActive = Boolean(professionalPosition);

  const effectivePhase: TrackingPhase = trackingActive
    ? (trackingPhase !== "idle" ? trackingPhase : "to_client")
    : "idle";

  const stepKey = phaseToStepKey(effectivePhase);

  /* ── Status badges ──────────────────────────────────── */

  const statusColors: Record<string, string> = {
    pendente: "bg-amber-100 text-amber-800",
    proposto: "bg-sky-100 text-sky-800",
    aceito: "bg-emerald-100 text-emerald-800",
    em_andamento: "bg-navy/10 text-navy",
    recusado: "bg-red-100 text-red-800",
    concluido: "bg-emerald-100 text-emerald-800",
  };

  const statusLabels: Record<string, string> = {
    pendente: "Aguardando Proposta",
    proposto: "Aguardando Aprovação",
    aceito: "Aprovado",
    em_andamento: "Em Andamento",
    recusado: "Recusado",
    concluido: "Concluído",
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 pt-24 pb-12 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy" />
        </main>
      </div>
    );
  }

  if (!booking) return null;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-24 pb-12">
        <div className="container max-w-3xl">
          {/* Header */}
          <button
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft size={16} /> Voltar ao Dashboard
          </button>

          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {isPro ? `Pedido de ${otherName}` : `Serviço com ${otherName}`}
              </h1>
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                <Calendar size={13} />
                Criado em {format(new Date(booking.created_at), "dd MMM yyyy, HH:mm", { locale: ptBR })}
              </p>
            </div>
            <span className={`text-xs font-medium px-3 py-1.5 rounded-full ${statusColors[booking.status]}`}>
              {statusLabels[booking.status] || booking.status}
            </span>
          </div>

          {/* Description */}
          <div className="rounded-xl border bg-card p-5 mb-6">
            <p className="text-sm font-medium text-muted-foreground mb-1">Descrição do serviço</p>
            <p className="text-foreground">{booking.description}</p>
            {booking.address && (
              <div className="flex items-center gap-2 mt-3">
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <MapPin size={13} />
                  Endereço: <span className="font-medium text-foreground">{booking.address}</span>
                </p>
                {isPro && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(booking.address || "");
                      toast.success("Endereço copiado!");
                    }}
                    className="text-xs text-navy hover:text-navy-light transition-colors flex items-center gap-1"
                  >
                    <Copy size={12} /> Copiar
                  </button>
                )}
              </div>
            )}
            {booking.preferred_date && (
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-3">
                <Calendar size={13} />
                Data pretendida: {format(new Date(booking.preferred_date), "dd/MM/yyyy")}
              </p>
            )}
          </div>

          {/* ═══ PHASE 1: PENDENTE ═══ */}
          {booking.status === "pendente" && (
            <div className="space-y-6">
              {isPro && (
                <div className="rounded-xl border-2 border-amber-200 bg-amber-50/50 p-6 space-y-4">
                  <h3 className="font-bold text-foreground flex items-center gap-2 text-lg">
                    <DollarSign size={18} /> Enviar Proposta ao Cliente
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Defina seu preço por hora, horas estimadas e materiais necessários.
                  </p>

                  <PriceSuggestion skills={profile?.skills ?? null} />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Preço/hora (R$)</Label>
                      <Input type="number" min="0" step="5" placeholder="80" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Horas estimadas</Label>
                      <Input type="number" min="0" step="0.5" placeholder="3" value={estimatedHours} onChange={(e) => setEstimatedHours(e.target.value)} />
                    </div>
                  </div>

                  {/* Materials during proposal */}
                  <div className="rounded-lg border bg-card p-4 space-y-3">
                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <ShoppingCart size={14} /> Materiais Necessários (opcional)
                    </h4>
                    <div className="flex gap-2">
                      <Input placeholder="Nome do item" value={newItemName} onChange={(e) => setNewItemName(e.target.value)} className="flex-1" />
                      <Input type="number" min="0" step="0.01" placeholder="Preço" value={newItemPrice} onChange={(e) => setNewItemPrice(e.target.value)} className="w-24" />
                      <Button size="sm" className="bg-navy hover:bg-navy-light text-primary-foreground" onClick={addItem}>
                        <Plus size={14} />
                      </Button>
                    </div>
                    {items.length > 0 && (
                      <div className="space-y-1.5">
                        {items.map((item) => (
                          <div key={item.id} className="flex items-center justify-between rounded-lg border p-2 text-sm">
                            <span className="text-foreground">{item.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">R$ {item.price.toFixed(2)}</span>
                              <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground" onClick={() => removeItem(item.id)}>
                                <Trash2 size={12} />
                              </Button>
                            </div>
                          </div>
                        ))}
                        <p className="text-xs text-muted-foreground text-right">
                          Subtotal materiais: R$ {items.reduce((s, i) => s + i.price, 0).toFixed(2)}
                        </p>
                      </div>
                    )}
                  </div>

                  {parseFloat(hourlyRate) > 0 && parseFloat(estimatedHours) > 0 && (
                    <div className="rounded-lg bg-card border p-3 text-sm">
                      {(() => {
                        const r = parseFloat(hourlyRate);
                        const h = parseFloat(estimatedHours);
                        const mat = items.reduce((s, i) => s + i.price, 0);
                        const labor = r * h;
                        const sub = labor + mat;
                        const fee = sub * 0.1;
                        return (
                          <>
                            <p className="text-muted-foreground">
                              Mão de obra: <span className="font-medium text-foreground">R$ {labor.toFixed(2)}</span>
                              {mat > 0 && <> · Materiais: <span className="font-medium text-foreground">R$ {mat.toFixed(2)}</span></>}
                              {" "}· Taxa 10%: <span className="font-medium text-foreground">R$ {fee.toFixed(2)}</span>
                            </p>
                            <p className="font-bold text-foreground mt-1">
                              Total estimado: R$ {(sub + fee).toFixed(2)}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  )}

                  <Button onClick={sendProposal} className="w-full bg-navy hover:bg-navy-light text-primary-foreground h-12">
                    <Send size={16} /> Enviar Proposta
                  </Button>
                </div>
              )}

              {isClient && (
                <div className="rounded-xl border bg-card p-6 text-center space-y-3">
                  <Clock size={32} className="mx-auto text-amber-500" />
                  <h3 className="font-semibold text-foreground">Aguardando Proposta</h3>
                  <p className="text-sm text-muted-foreground">
                    O profissional está preparando o orçamento. Você será notificado assim que a proposta for enviada.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ═══ PHASE 2: PROPOSTO ═══ */}
          {booking.status === "proposto" && (
            <div className="space-y-6">
              {isClient && (
                <div className="rounded-xl border-2 border-sky-200 bg-sky-50/50 p-6 space-y-5">
                  <div className="text-center space-y-2">
                    <DollarSign size={32} className="mx-auto text-sky-600" />
                    <h3 className="font-bold text-foreground text-xl">Proposta Recebida</h3>
                    <p className="text-sm text-muted-foreground">Revise os values abaixo e aprove para iniciar o serviço.</p>
                  </div>

                  <div className="rounded-lg border bg-card p-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Preço por hora</span>
                      <span className="font-medium text-foreground">R$ {proRate.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Horas estimadas</span>
                      <span className="font-medium text-foreground">{hours}h</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Mão de obra</span>
                      <span className="font-medium text-foreground">R$ {laborTotal.toFixed(2)}</span>
                    </div>

                    {items.length > 0 && (
                      <>
                        <div className="border-t" />
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Materiais</p>
                        {items.map((item) => (
                          <div key={item.id} className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{item.name}</span>
                            <span className="font-medium text-foreground">R$ {item.price.toFixed(2)}</span>
                          </div>
                        ))}
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Subtotal materiais</span>
                          <span className="font-medium text-foreground">R$ {itemsTotal.toFixed(2)}</span>
                        </div>
                      </>
                    )}

                    <div className="border-t" />
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Taxa da plataforma (10%)</span>
                      <span className="font-medium text-foreground">R$ {platformFee.toFixed(2)}</span>
                    </div>
                    <div className="border-t" />
                    <div className="flex justify-between font-bold text-lg">
                      <span>Total Estimado</span>
                      <span>R$ {grandTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button onClick={approveProposal} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-base">
                      <Check size={18} /> Aprovar Orçamento
                    </Button>
                    <Button onClick={rejectProposal} variant="outline" className="flex-1 h-12 text-base text-destructive border-destructive/30 hover:bg-destructive/10">
                      <X size={18} /> Recusar
                    </Button>
                  </div>
                </div>
              )}

              {isPro && (
                <div className="rounded-xl border bg-card p-6 text-center space-y-3">
                  <Clock size={32} className="mx-auto text-sky-500" />
                  <h3 className="font-semibold text-foreground">Aguardando Aprovação do Cliente</h3>
                  <p className="text-sm text-muted-foreground">
                    Sua proposta de R$ {proRate.toFixed(2)}/h × {hours}h foi enviada. Aguarde o cliente aprovar para iniciar.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ═══ PHASE 3: ACEITO / EM_ANDAMENTO ═══ */}
          {(booking.status === "aceito" || booking.status === "em_andamento") && (
            <div className="space-y-6">
              {/* Pro: Start Work */}
              {isPro && booking.status === "aceito" && (
                <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/50 p-5 text-center space-y-3">
                  <CheckCircle2 size={28} className="mx-auto text-emerald-600" />
                  <p className="font-semibold text-foreground">Orçamento aprovado pelo cliente!</p>
                  <Button onClick={startWork} className="bg-navy hover:bg-navy-light text-primary-foreground h-11">
                    <Navigation size={16} /> Iniciar Execução do Serviço
                  </Button>
                </div>
              )}

              {/* Hourly rate + Hours (Professional edit) */}
              {isPro && (
                <div className="rounded-xl border bg-card p-5 space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <DollarSign size={16} /> Preço e Horas
                  </h3>
                  <PriceSuggestion skills={profile?.skills ?? null} />
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Preço/hora (R$)</Label>
                      <div className="flex gap-2">
                        <Input type="number" min="0" step="5" placeholder="80" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
                        <Button size="sm" variant="outline" onClick={saveHourlyRate}><Check size={14} /></Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Horas estimadas</Label>
                      <div className="flex gap-2">
                        <Input type="number" min="0" step="0.5" placeholder="3" value={estimatedHours} onChange={(e) => setEstimatedHours(e.target.value)} />
                        <Button size="sm" variant="outline" onClick={saveEstimatedHours}><Check size={14} /></Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Client: show rate info */}
              {isClient && proRate > 0 && (
                <div className="rounded-xl border bg-card p-5">
                  <h3 className="font-semibold text-foreground flex items-center gap-2 mb-2">
                    <DollarSign size={16} /> Valores do Profissional
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Preço/hora: <span className="font-medium text-foreground">R$ {proRate.toFixed(2)}</span>
                    {hours > 0 && <> · Estimativa: <span className="font-medium text-foreground">{hours}h</span></>}
                  </p>
                </div>
              )}

              {/* Shopping List */}
              <div className="rounded-xl border bg-card p-5 space-y-4">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <ShoppingCart size={16} /> Lista de Materiais
                </h3>

                {isPro && (
                  <div className="flex gap-2">
                    <Input placeholder="Nome do item (ex: 2m de fio)" value={newItemName} onChange={(e) => setNewItemName(e.target.value)} className="flex-1" />
                    <Input type="number" min="0" step="0.01" placeholder="Preço" value={newItemPrice} onChange={(e) => setNewItemPrice(e.target.value)} className="w-24" />
                    <Button size="sm" className="bg-navy hover:bg-navy-light text-primary-foreground" onClick={addItem}>
                      <Plus size={14} />
                    </Button>
                  </div>
                )}

                {items.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    {isPro ? "Adicione os materiais necessários acima." : "O profissional ainda não adicionou materiais."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((item) => {
                      const itemStatusColor =
                        item.status === "aceito" ? "bg-emerald-100 text-emerald-800"
                        : item.status === "recusado" ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800";
                      return (
                        <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Package size={14} className="text-muted-foreground shrink-0" />
                            <span className="text-sm text-foreground truncate">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-medium text-foreground">R$ {item.price.toFixed(2)}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${itemStatusColor}`}>
                              {item.status === "aceito" ? "Aceito" : item.status === "recusado" ? "Recusado" : "Pendente"}
                            </span>
                            {isClient && item.status === "pendente" && (
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-600 hover:bg-emerald-50" onClick={() => updateItemStatus(item.id, "aceito")}>
                                  <Check size={14} />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => updateItemStatus(item.id, "recusado")}>
                                  <X size={14} />
                                </Button>
                              </div>
                            )}
                            {isPro && (
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={() => removeItem(item.id)}>
                                <Trash2 size={14} />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Partner Stores — Professional only with dynamic store selection */}
              {isPro && hasItemsToBuy && (
                <div className="rounded-xl border bg-card p-5 space-y-3">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <Store size={16} /> Lojas Parceiras – Selecione para traçar rota
                  </h3>
                  <p className="text-xs text-muted-foreground">Destino final: {booking.address || "Endereço do cliente"}</p>
                  <div className="space-y-2">
                    {PARTNER_STORES.map((store) => {
                      const isSelected = selectedStore?.name === store.name;
                      return (
                        <button
                          key={store.name}
                          type="button"
                          onClick={() => handleSelectStore(store)}
                          className={`w-full flex items-center justify-between rounded-lg p-3 transition-all text-left ${
                            isSelected
                              ? "bg-navy/10 border-2 border-navy"
                              : "bg-surface border border-transparent hover:border-navy/30"
                          }`}
                        >
                          <div>
                            <p className="text-sm font-medium text-foreground">{store.name}</p>
                            <p className="text-xs text-muted-foreground">{store.address}</p>
                          </div>
                          {isSelected && (
                            <span className="text-xs font-medium text-navy bg-navy/10 px-2 py-1 rounded-full">
                              Selecionada ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedStore && trackingPhase === "to_store" && (
                    <Button
                      onClick={handleLeaveStore}
                      className="w-full bg-amber-500 hover:bg-amber-600 text-white h-11"
                    >
                      <Navigation size={16} /> Saindo de {selectedStore.name}
                    </Button>
                  )}
                </div>
              )}

              {/* Tracking Map — Both views */}
              {(booking.status === "em_andamento" || trackingActive) && (
                <>
                  {isPro && !trackingActive && !selectedStore && (
                    <div className="rounded-xl border bg-card p-5 text-center space-y-3">
                      <Navigation size={24} className="mx-auto text-navy" />
                      <p className="text-sm text-muted-foreground">Inicie a simulação de trajeto direto para o cliente</p>
                      <Button onClick={startTrackingSimulation} className="bg-navy hover:bg-navy-light text-primary-foreground">
                        <MapPin size={14} /> Simular Trajeto Direto
                      </Button>
                    </div>
                  )}

                  {(trackingActive || trackingPhase !== "idle") && (
                    <div className="space-y-4">
                      {/* Step indicator */}
                      <div className="rounded-xl border bg-card p-5 space-y-4">
                        <h3 className="font-semibold text-foreground flex items-center gap-2">
                          <Navigation size={16} /> Acompanhamento em Tempo Real
                        </h3>
                        <div className="flex items-center gap-2">
                          {TRACKING_STEPS.map((s, i) => {
                            const currentStepIndex = Math.max(0, TRACKING_STEPS.findIndex((ts) => ts.key === stepKey));
                            const done = i <= currentStepIndex;
                            const current = i === currentStepIndex;
                            const Icon = s.icon;
                            return (
                              <div key={s.key} className="flex items-center gap-2 flex-1">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 ${
                                  done ? current ? "bg-navy text-primary-foreground animate-pulse" : "bg-navy/20 text-navy" : "bg-muted text-muted-foreground"
                                }`}>
                                  <Icon size={18} />
                                </div>
                                {i < TRACKING_STEPS.length - 1 && (
                                  <div className={`h-0.5 flex-1 rounded transition-colors duration-500 ${i < currentStepIndex ? "bg-navy/40" : "bg-muted"}`} />
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground">
                          {TRACKING_STEPS.map((s) => (
                            <span key={s.key} className="text-center flex-1">{s.label}</span>
                          ))}
                        </div>
                      </div>

                      {/* Map */}
                      <TrackingMap
                        phase={effectivePhase}
                        active={true}
                        professionalPosition={professionalPosition}
                        selectedStore={selectedStore}
                        clientAddress={booking.address}
                      />
                    </div>
                  )}

                  {isClient && !trackingActive && (
                    <div className="rounded-xl border bg-card p-5 space-y-2">
                      <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <Navigation size={16} /> Acompanhamento em Tempo Real
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Aguardando o profissional iniciar o deslocamento para {booking.address || "o endereço do serviço"}.
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* Invoice Summary */}
              <InvoiceSummary
                professionalName={isPro ? profile?.full_name || "" : otherName}
                hourlyRate={proRate}
                hoursWorked={hours}
                acceptedItems={acceptedItems.map((i) => ({ name: i.name, price: i.price }))}
              />

              {/* Finalize */}
              {isClient && booking.status === "em_andamento" && !showPayment && (
                <Button onClick={finalizeService} className="w-full bg-navy hover:bg-navy-light text-primary-foreground h-12">
                  <CheckCircle2 size={18} /> Finalizar Serviço e Pagar
                </Button>
              )}

              {showPayment && (
                <PaymentConfirmation total={grandTotal} onComplete={onPaymentComplete} />
              )}
            </div>
          )}

          {/* ═══ PHASE: RECUSADO ═══ */}
          {booking.status === "recusado" && (
            <div className="rounded-xl border-2 border-red-200 bg-red-50/50 p-8 text-center space-y-3">
              <X size={48} className="mx-auto text-red-500" />
              <h2 className="text-xl font-bold text-foreground">Pedido Recusado</h2>
              <p className="text-muted-foreground">Este pedido foi recusado.</p>
              {isClient && (
                <Button onClick={rebook} variant="outline">
                  <RefreshCw size={16} /> Refazer Solicitação
                </Button>
              )}
            </div>
          )}

          {/* ═══ PHASE: CONCLUÍDO ═══ */}
          {booking.status === "concluido" && (
            <div className="space-y-6">
              <InvoiceSummary
                professionalName={isPro ? profile?.full_name || "" : otherName}
                hourlyRate={proRate}
                hoursWorked={hours}
                acceptedItems={acceptedItems.map((i) => ({ name: i.name, price: i.price }))}
              />

              <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/50 p-8 text-center space-y-4">
                <CheckCircle2 size={48} className="mx-auto text-emerald-600" />
                <h2 className="text-xl font-bold text-foreground">Serviço Concluído!</h2>
                <p className="text-muted-foreground">O serviço com {otherName} foi finalizado com sucesso.</p>

                {isClient && !hasReviewed && (
                  <Button onClick={() => setShowRating(true)} className="bg-navy hover:bg-navy-light text-primary-foreground">
                    ⭐ Avaliar Profissional
                  </Button>
                )}

                {isClient && hasReviewed && (
                  <p className="text-sm text-emerald-600 font-medium">✓ Avaliação enviada</p>
                )}

                {isClient && (
                  <Button onClick={rebook} variant="outline">
                    <RefreshCw size={16} /> Recontratar Profissional
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Floating Chat */}
      {booking && ["proposto", "aceito", "em_andamento", "concluido"].includes(booking.status) && (
        <BookingChat
          bookingId={booking.id}
          otherName={otherName}
          otherAvatarUrl={_otherProfile?.avatar_url}
          myAvatarUrl={profile?.avatar_url}
          myName={profile?.full_name}
        />
      )}

      {/* Rating Modal */}
      {booking && (
        <RatingModal
          open={showRating}
          onOpenChange={setShowRating}
          bookingId={booking.id}
          professionalId={booking.professional_id}
          professionalName={isPro ? profile?.full_name || "" : otherName}
        />
      )}
    </div>
  );
};

export default BookingDetail;
