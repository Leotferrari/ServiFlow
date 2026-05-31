import { useState, useEffect, useMemo } from "react";
import Navbar from "@/components/Navbar";
import ProfessionalCard from "@/components/ProfessionalCard";
import BookingModal from "@/components/BookingModal";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Search, Users, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;

const SKILL_CATEGORIES = [
  "Eletricista", "Encanador", "Pintor", "Faxina", "Jardinagem",
  "Montagem", "Marcenaria", "Manutenção", "Hidráulica", "Limpeza",
];

const PRICE_RANGES = [
  { label: "Até R$ 50/h", min: 0, max: 50 },
  { label: "R$ 50 – R$ 100/h", min: 50, max: 100 },
  { label: "R$ 100 – R$ 150/h", min: 100, max: 150 },
  { label: "Acima de R$ 150/h", min: 150, max: Infinity },
];

const Servicos = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [professionals, setProfessionals] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [selectedPriceRange, setSelectedPriceRange] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedPro, setSelectedPro] = useState<Profile | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const fetchProfessionals = async () => {
      const { data } = await supabase.rpc("get_public_profiles");
      const currentUserId = (await supabase.auth.getUser()).data.user?.id;
      const pros = ((data as unknown as Profile[]) ?? []).filter(
        (p) => p.user_role === "profissional" && p.onboarding_completed && p.user_id !== currentUserId
      );
      setProfessionals(pros);
      setLoading(false);
    };
    fetchProfessionals();
  }, []);

  const filtered = useMemo(() => {
    let result = professionals;

    // Text search
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.full_name.toLowerCase().includes(q) ||
          p.location?.toLowerCase().includes(q) ||
          p.skills?.some((s) => s.toLowerCase().includes(q))
      );
    }

    // Skill category filter
    if (selectedSkill) {
      result = result.filter((p) =>
        p.skills?.some((s) => s.toLowerCase() === selectedSkill.toLowerCase())
      );
    }

    // Price range filter
    if (selectedPriceRange !== null) {
      const range = PRICE_RANGES[selectedPriceRange];
      result = result.filter((p) => {
        const rate = p.hourly_rate ?? 0;
        return rate >= range.min && rate < range.max;
      });
    }

    return result;
  }, [search, professionals, selectedSkill, selectedPriceRange]);

  const hasActiveFilters = selectedSkill !== null || selectedPriceRange !== null;

  const clearFilters = () => {
    setSelectedSkill(null);
    setSelectedPriceRange(null);
  };

  const handleRequestQuote = (pro: Profile) => {
    if (!session) {
      navigate("/auth");
      return;
    }
    setSelectedPro(pro);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-24 pb-12">
        <div className="container">
          <h1 className="text-3xl font-bold text-foreground mb-2">Buscar Profissionais</h1>
          <p className="text-muted-foreground mb-8">Encontre o profissional ideal para o seu projeto</p>

          {/* Search + Filter toggle */}
          <div className="flex gap-3 max-w-xl mb-4">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, habilidade ou localização..."
                className="pl-10 h-12"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button
              variant={showFilters ? "default" : "outline"}
              className={showFilters ? "bg-navy hover:bg-navy-light text-primary-foreground h-12" : "h-12"}
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal size={16} />
              <span className="hidden sm:inline ml-2">Filtros</span>
            </Button>
          </div>

          {/* Filter panel */}
          {showFilters && (
            <div className="rounded-xl border bg-card p-5 mb-6 space-y-4 animate-in slide-in-from-top-2 duration-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Filtrar por</h3>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground hover:text-foreground">
                    <X size={14} className="mr-1" /> Limpar filtros
                  </Button>
                )}
              </div>

              {/* Skill categories */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Categoria</p>
                <div className="flex flex-wrap gap-2">
                  {SKILL_CATEGORIES.map((skill) => (
                    <button
                      key={skill}
                      onClick={() => setSelectedSkill(selectedSkill === skill ? null : skill)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        selectedSkill === skill
                          ? "bg-navy text-primary-foreground"
                          : "bg-surface text-graphite hover:bg-surface-hover"
                      }`}
                    >
                      {skill}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price range */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Faixa de preço</p>
                <div className="flex flex-wrap gap-2">
                  {PRICE_RANGES.map((range, i) => (
                    <button
                      key={range.label}
                      onClick={() => setSelectedPriceRange(selectedPriceRange === i ? null : i)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        selectedPriceRange === i
                          ? "bg-navy text-primary-foreground"
                          : "bg-surface text-graphite hover:bg-surface-hover"
                      }`}
                    >
                      {range.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Active filter badges */}
          {hasActiveFilters && !showFilters && (
            <div className="flex gap-2 mb-6">
              {selectedSkill && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-navy/10 text-navy">
                  {selectedSkill}
                  <button onClick={() => setSelectedSkill(null)}><X size={12} /></button>
                </span>
              )}
              {selectedPriceRange !== null && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-navy/10 text-navy">
                  {PRICE_RANGES[selectedPriceRange].label}
                  <button onClick={() => setSelectedPriceRange(null)}><X size={12} /></button>
                </span>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Users size={48} className="mx-auto text-muted-foreground/40 mb-4" />
              <p className="text-muted-foreground">
                {search || hasActiveFilters
                  ? "Nenhum profissional encontrado para sua busca."
                  : "Nenhum profissional cadastrado ainda. Seja o primeiro!"}
              </p>
              {hasActiveFilters && (
                <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-4">
                {filtered.length} profissional{filtered.length !== 1 ? "is" : ""} encontrado{filtered.length !== 1 ? "s" : ""}
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((pro) => (
                  <ProfessionalCard
                    key={pro.id}
                    professional={pro}
                    onRequestQuote={handleRequestQuote}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </main>

      <BookingModal
        professional={selectedPro}
        open={modalOpen}
        onOpenChange={setModalOpen}
      />
    </div>
  );
};

export default Servicos;
