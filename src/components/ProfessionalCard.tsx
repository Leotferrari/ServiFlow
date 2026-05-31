import { DollarSign, MapPin, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/UserAvatar";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;

interface ProfessionalCardProps {
  professional: Profile;
  onRequestQuote: (professional: Profile) => void;
}

const ProfessionalCard = ({ professional, onRequestQuote }: ProfessionalCardProps) => {
  const bioPreview = professional.bio && professional.bio.length > 120
    ? professional.bio.slice(0, 120) + "…"
    : professional.bio;

  return (
    <div className="rounded-xl border bg-card p-6 flex flex-col gap-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-4">
        <UserAvatar
          avatarUrl={professional.avatar_url}
          fullName={professional.full_name}
          size="lg"
        />
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground truncate">{professional.full_name}</h3>
          {professional.location && (
            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
              <MapPin size={13} />
              {professional.location}
            </p>
          )}
          <div className="flex items-center gap-3 mt-0.5">
            {professional.average_rating && (
              <p className="text-sm text-amber-600 flex items-center gap-1">
                <Star size={13} className="fill-amber-400 text-amber-400" />
                {Number(professional.average_rating).toFixed(1)}
              </p>
            )}
            {professional.hourly_rate && (
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <DollarSign size={13} />
                R$ {Number(professional.hourly_rate).toFixed(0)}/h
              </p>
            )}
          </div>
        </div>
      </div>

      {professional.skills && professional.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {professional.skills.map((skill) => (
            <span
              key={skill}
              className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-navy/10 text-navy"
            >
              {skill}
            </span>
          ))}
        </div>
      )}

      {bioPreview && (
        <p className="text-sm text-muted-foreground leading-relaxed">{bioPreview}</p>
      )}

      <Button
        onClick={() => onRequestQuote(professional)}
        className="mt-auto bg-navy hover:bg-navy-light text-primary-foreground"
        size="sm"
      >
        <Send size={14} />
        Solicitar Orçamento
      </Button>
    </div>
  );
};

export default ProfessionalCard;
