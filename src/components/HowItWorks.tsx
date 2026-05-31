import { Search, ClipboardList, MessageSquare, Star, UserPlus, Briefcase, Bell, BadgeCheck } from "lucide-react";

interface StepCardProps {
  icon: React.ElementType;
  step: number;
  title: string;
  description: string;
}

const StepCard = ({ icon: Icon, step, title, description }: StepCardProps) => (
  <div className="group relative flex flex-col items-center text-center p-6 rounded-2xl bg-background border hover:border-navy/20 hover:shadow-lg hover:shadow-navy/5 transition-all duration-300">
    <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-surface text-navy mb-4 group-hover:bg-navy group-hover:text-primary-foreground transition-colors duration-300">
      <Icon size={22} />
    </div>
    <span className="text-xs font-semibold text-graphite-light uppercase tracking-widest mb-2">
      Passo {step}
    </span>
    <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
    <p className="text-sm text-graphite-light leading-relaxed">{description}</p>
  </div>
);

const clientSteps = [
  { icon: Search, title: "Busque", description: "Encontre profissionais qualificados na sua região filtrando por categoria e avaliação." },
  { icon: ClipboardList, title: "Solicite", description: "Descreva o que precisa e receba orçamentos de profissionais interessados." },
  { icon: MessageSquare, title: "Converse", description: "Tire dúvidas diretamente com o profissional pelo chat integrado." },
  { icon: Star, title: "Avalie", description: "Após o serviço, avalie o profissional e ajude a comunidade." },
];

const providerSteps = [
  { icon: UserPlus, title: "Cadastre-se", description: "Crie seu perfil profissional em minutos, destacando suas habilidades." },
  { icon: Briefcase, title: "Receba pedidos", description: "Clientes enviam solicitações compatíveis com seu perfil automaticamente." },
  { icon: Bell, title: "Negocie", description: "Envie orçamentos, combine detalhes e confirme o serviço." },
  { icon: BadgeCheck, title: "Cresça", description: "Conquiste avaliações positivas e aumente sua visibilidade na plataforma." },
];

const HowItWorks = () => {
  return (
    <section id="como-funciona" className="py-20 md:py-28 bg-surface">
      <div className="container">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground mb-4">
            Como funciona
          </h2>
          <p className="text-graphite-light text-lg">
            Uma jornada simples e transparente para ambos os lados.
          </p>
        </div>

        {/* Clients */}
        <div className="mb-16">
          <h3 className="text-sm font-semibold text-navy uppercase tracking-widest text-center mb-8">
            Para Clientes
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {clientSteps.map((s, i) => (
              <StepCard key={s.title} icon={s.icon} step={i + 1} title={s.title} description={s.description} />
            ))}
          </div>
        </div>

        {/* Providers */}
        <div>
          <h3 className="text-sm font-semibold text-navy uppercase tracking-widest text-center mb-8">
            Para Profissionais
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {providerSteps.map((s, i) => (
              <StepCard key={s.title} icon={s.icon} step={i + 1} title={s.title} description={s.description} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
