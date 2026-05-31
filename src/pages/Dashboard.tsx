import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import { MapPin, Wrench, FileText, CheckCircle, Clock, Calendar, User, X, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type Booking = Tables<"bookings">;

/* ── Professional Onboarding ─────────────────────────────── */

const ProfessionalOnboarding = () => {
  const { user, refreshProfile } = useAuth();
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState("");
  const [location, setLocation] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        bio,
        skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
        location,
        hourly_rate: parseFloat(hourlyRate) || null,
        onboarding_completed: true,
      })
      .eq("user_id", user.id);

    if (error) {
      toast.error("Erro ao salvar", { description: error.message });
    } else {
      toast.success("Perfil atualizado!");
      await refreshProfile();
    }
    setLoading(false);
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-navy/10 mb-4">
          <Wrench size={28} className="text-navy" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">Complete seu perfil profissional</h2>
        <p className="text-muted-foreground mt-1">Essas informações ajudarão clientes a encontrar você</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="bio" className="flex items-center gap-2"><FileText size={14} /> Sobre você</Label>
          <Textarea id="bio" placeholder="Descreva sua experiência..." value={bio} onChange={(e) => setBio(e.target.value)} rows={4} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="skills" className="flex items-center gap-2"><Wrench size={14} /> Habilidades</Label>
          <Input id="skills" placeholder="Ex: Eletricista, Encanador (separados por vírgula)" value={skills} onChange={(e) => setSkills(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="location" className="flex items-center gap-2"><MapPin size={14} /> Localização</Label>
          <Input id="location" placeholder="Ex: São Paulo, SP" value={location} onChange={(e) => setLocation(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="hourlyRate" className="flex items-center gap-2"><DollarSign size={14} /> Preço por Hora (R$)</Label>
          <Input id="hourlyRate" type="number" min="0" step="5" placeholder="Ex: 80" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
        </div>
        <Button type="submit" className="w-full bg-navy hover:bg-navy-light text-primary-foreground" disabled={loading}>
          {loading ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground" /> : <><CheckCircle size={16} /> Salvar e continuar</>}
        </Button>
      </form>
    </div>
  );
};

/* ── Booking Requests List (Professional) ────────────────── */

const BookingRequests = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<(Booking & { client_name?: string })[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBookings = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("professional_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (data && data.length > 0) {
        const clientIds = [...new Set(data.map((b) => b.client_id))].filter(Boolean);
        
        if (clientIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name")
            .in("user_id", clientIds);

          const nameMap = new Map(profiles?.map((p) => [p.user_id, p.full_name]));
          setBookings(data.map((b) => ({ ...b, client_name: nameMap.get(b.client_id) || "Cliente" })));
        } else {
          setBookings(data);
        }
      } else {
        setBookings([]);
      }
    } catch (err: any) {
      console.error("Erro ao buscar solicitações:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();

    const channel = supabase
      .channel("bookings-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => {
        fetchBookings();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const updateStatus = async (id: string, status: "aceito" | "recusado") => {
    const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
    if (error) {
      toast.error("Erro ao atualizar status");
    } else {
      toast.success(status === "aceito" ? "Solicitação aceita!" : "Solicitação recusada");
      fetchBookings();
    }
  };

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

  if (loading) return <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-navy" /></div>;

  return (
    <div>
      <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
        <Clock size={20} /> Novas Solicitações
      </h2>

      {bookings.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
          Nenhuma solicitação ainda. Seu perfil está visível no marketplace!
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="rounded-xl border bg-card p-5 space-y-3 cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(`/booking/${b.id}`)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center">
                    <User size={16} className="text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{b.client_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(b.created_at), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusColors[b.status]}`}>
                  {statusLabels[b.status] || b.status}
                </span>
              </div>

              <p className="text-sm text-foreground">{b.description}</p>

              {b.preferred_date && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar size={12} />
                  Data pretendida: {format(new Date(b.preferred_date), "dd/MM/yyyy")}
                </p>
              )}

              {b.status === "pendente" && (
                <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                  <Button size="sm" className="bg-navy hover:bg-navy-light text-primary-foreground" onClick={() => navigate(`/booking/${b.id}`)}>
                    <DollarSign size={14} /> Enviar Proposta
                  </Button>
                  <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => updateStatus(b.id, "recusado")}>
                    <X size={14} /> Recusar
                  </Button>
                </div>
              )}

              {["proposto", "aceito", "em_andamento"].includes(b.status) && (
                <Button size="sm" variant="outline" className="mt-1" onClick={(e) => { e.stopPropagation(); navigate(`/booking/${b.id}`); }}>
                  Ver detalhes →
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ── Client Bookings List ────────────────────────────────── */

const ClientBookings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<(Booking & { pro_name?: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      if (!user) return;
      try {
        const { data, error } = await supabase
          .from("bookings")
          .select("*")
          .eq("client_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (data && data.length > 0) {
          const proIds = [...new Set(data.map((b) => b.professional_id))].filter(Boolean);
          
          if (proIds.length > 0) {
            const { data: profiles } = await supabase
              .from("profiles")
              .select("user_id, full_name")
              .in("user_id", proIds);

            const nameMap = new Map(profiles?.map((p) => [p.user_id, p.full_name]));
            setBookings(data.map((b) => ({ ...b, pro_name: nameMap.get(b.professional_id) || "Profissional" })));
          } else {
            setBookings(data);
          }
        } else {
          setBookings([]);
        }
      } catch (err: any) {
        console.error("Erro ao buscar pedidos:", err.message);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [user]);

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

  if (loading) return <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-navy" /></div>;

  return (
    <div>
      <h2 className="text-xl font-semibold text-foreground mb-4">Meus Pedidos</h2>
      {bookings.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
          Você ainda não fez nenhuma solicitação.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="rounded-xl border bg-card p-5 space-y-2 cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(`/booking/${b.id}`)}
            >
              <div className="flex items-center justify-between">
                <p className="font-medium text-foreground">{b.pro_name}</p>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusColors[b.status]}`}>
                  {statusLabels[b.status] || b.status}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">{b.description}</p>
              {b.preferred_date && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar size={12} />
                  {format(new Date(b.preferred_date), "dd/MM/yyyy")}
                </p>
              )}
              {["proposto", "aceito", "em_andamento", "concluido"].includes(b.status) && (
                <Button size="sm" variant="outline" className="mt-1" onClick={(e) => { e.stopPropagation(); navigate(`/booking/${b.id}`); }}>
                  {b.status === "proposto" ? "Ver Proposta →" : "Ver detalhes →"}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ── Dashboard ───────────────────────────────────────────── */

const Dashboard = () => {
  const { profile, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy" />
        </div>
      </div>
    );
  }

  const showOnboarding = profile?.user_role === "profissional" && !profile.onboarding_completed;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-24 pb-12">
        <div className="container">
          {showOnboarding ? (
            <ProfessionalOnboarding />
          ) : (
            <div className="space-y-8">
              <div>
                <h1 className="text-3xl font-bold text-foreground mb-2">
                  Olá, {profile?.full_name || "Usuário"}! 👋
                </h1>
                <p className="text-muted-foreground">
                  {profile?.user_role === "profissional"
                    ? "Gerencie seus serviços e solicitações"
                    : "Encontre os melhores profissionais para seus projetos"}
                </p>
              </div>

              {profile?.user_role === "profissional" ? (
                <BookingRequests />
              ) : (
                <ClientBookings />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
