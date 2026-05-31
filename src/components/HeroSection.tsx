import { ArrowRight, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const HeroSection = () => {
  return (
    <section className="relative pt-32 pb-20 md:pt-40 md:pb-32 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(220_60%_22%/0.08),transparent)]" />

      <div className="container relative">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-8 rounded-full bg-surface border text-sm font-medium text-graphite">
            <Zap size={14} className="text-navy" />
            Conectando talentos a oportunidades
          </div>

          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.1] text-foreground mb-6">
            Encontre o profissional
            <br />
            <span className="text-navy">ideal para você</span>
          </h1>

          <p className="text-lg md:text-xl text-graphite-light max-w-xl mx-auto mb-10 leading-relaxed">
            O ServiFlow conecta prestadores de serviços qualificados a clientes em busca de soluções rápidas, seguras e transparentes.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/servicos">
              <Button size="lg" className="bg-navy hover:bg-navy-light text-primary-foreground px-8 h-12 text-base">
                Buscar Profissionais
                <ArrowRight size={18} className="ml-2" />
              </Button>
            </Link>
            <Link to="/auth">
              <Button variant="outline" size="lg" className="px-8 h-12 text-base border-border text-graphite hover:text-navy hover:border-navy/30">
                Anunciar Serviço
              </Button>
            </Link>
          </div>

          <div className="flex items-center justify-center gap-6 mt-12 text-sm text-graphite-light">
            <div className="flex items-center gap-1.5">
              <Shield size={15} className="text-navy" />
              Profissionais verificados
            </div>
            <span className="w-px h-4 bg-border" />
            <div className="flex items-center gap-1.5">
              <Zap size={15} className="text-navy" />
              Resposta em minutos
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
