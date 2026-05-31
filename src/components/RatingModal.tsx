import { useState } from "react";
import { Star, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface RatingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingId: string;
  professionalId: string;
  professionalName: string;
}

const RatingModal = ({ open, onOpenChange, bookingId, professionalId, professionalName }: RatingModalProps) => {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!user || rating === 0) return;
    setLoading(true);

    const { error } = await supabase.from("reviews").insert({
      booking_id: bookingId,
      reviewer_id: user.id,
      professional_id: professionalId,
      rating,
      comment: comment.trim() || null,
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("Você já avaliou este serviço.");
      } else {
        toast.error("Erro ao enviar avaliação", { description: error.message });
      }
    } else {
      toast.success("Avaliação enviada! Obrigado pelo feedback.");
      onOpenChange(false);
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Avalie o serviço</DialogTitle>
          <DialogDescription>
            Como foi sua experiência com <strong>{professionalName}</strong>?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Stars */}
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoveredStar || rating);
              return (
                <button
                  key={star}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(0)}
                  onClick={() => setRating(star)}
                  className="transition-transform hover:scale-110"
                >
                  <Star
                    size={36}
                    className={active ? "text-amber-400 fill-amber-400" : "text-muted-foreground/30"}
                  />
                </button>
              );
            })}
          </div>

          {rating > 0 && (
            <p className="text-center text-sm text-muted-foreground">
              {rating === 1 && "Ruim 😞"}
              {rating === 2 && "Regular 😐"}
              {rating === 3 && "Bom 🙂"}
              {rating === 4 && "Muito Bom 😊"}
              {rating === 5 && "Excelente! 🤩"}
            </p>
          )}

          {/* Comment */}
          <div className="space-y-2">
            <Label>Comentário (opcional)</Label>
            <Textarea
              placeholder="Conte como foi o serviço..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </div>

          <Button
            onClick={handleSubmit}
            className="w-full bg-navy hover:bg-navy-light text-primary-foreground"
            disabled={rating === 0 || loading}
          >
            {loading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground" />
            ) : (
              <>
                <Send size={16} /> Enviar Avaliação
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RatingModal;
