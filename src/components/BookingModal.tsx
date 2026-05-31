import { useState, useEffect } from "react";
import { format } from "date-fns";
import { CalendarIcon, MapPin, Send, Loader2, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;

interface BookingModalProps {
  professional: Profile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const BookingModal = ({ professional, open, onOpenChange }: BookingModalProps) => {
  const { user } = useAuth();
  const [description, setDescription] = useState("");
  const [telefone, setTelefone] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [date, setDate] = useState<Date>();
  const [loading, setLoading] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);

  // Auto-fill address from CEP using ViaCEP
  useEffect(() => {
    const cleanCep = cep.replace(/\D/g, "");
    if (cleanCep.length !== 8) return;

    const fetchAddress = async () => {
      setCepLoading(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await res.json();
        if (!data.erro) {
          setStreet(data.logradouro || "");
          setNeighborhood(data.bairro || "");
          setCity(`${data.localidade} - ${data.uf}`);
        }
      } catch {
        // silently fail, user can type manually
      }
      cepLoading(false);
    };

    fetchAddress();
  }, [cep]);

  const formatCep = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    return digits;
  };

  // Máscara simples para ajudar o cliente a digitar o telefone no padrão (11) 99999-9999
  const formatTelefone = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length <= 10) {
      return digits.replace(/^(\d{2})(\d{4})(\d{0,4})$/, "($1) $2-$3").trim();
    }
    return digits.slice(0, 11).replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  };

  const fullAddress = [street, addressNumber, complement, neighborhood, city]
    .filter(Boolean)
    .join(", ");

  const isAddressValid = street.trim() && addressNumber.trim() && neighborhood.trim() && city.trim();
  const isPhoneValid = telefone.replace(/\D/g, "").length >= 10; // Valida se tem DDD + Número mínimo

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !professional) return;

    setLoading(true);
    const { error } = await supabase.from("bookings").insert({
      client_id: user.id,
      professional_id: professional.user_id,
      description: description.trim(),
      client_phone: telefone.replace(/\D/g, ""), // 🚀 SALVANDO APENAS OS NÚMEROS LIMPOS NO BANCO DE DADOS
      preferred_date: date ? format(date, "yyyy-MM-dd") : null,
      address: fullAddress,
      cep: cep.replace(/\D/g, "") || null,
      address_number: addressNumber.trim() || null,
      complement: complement.trim() || null,
      neighborhood: neighborhood.trim() || null,
      city: city.trim() || null,
    } as any);

    if (error) {
      toast.error("Erro ao enviar solicitação", { description: error.message });
    } else {
      toast.success("Solicitação enviada com sucesso!", {
        description: `${professional.full_name} receberá seu pedido.`,
      });
      setDescription("");
      setTelefone("");
      setCep("");
      setStreet("");
      setAddressNumber("");
      setComplement("");
      setNeighborhood("");
      setCity("");
      setDate(undefined);
      onOpenChange(false);
    }
    setLoading(false);
  };

  return (
    <div className="pointer-events-auto">
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Solicitar Orçamento</DialogTitle>
            <DialogDescription>
              Envie uma solicitação para <strong>{professional?.full_name}</strong>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="booking-desc">O que você precisa?</Label>
              <Textarea
                id="booking-desc"
                placeholder="Descreva brevemente o serviço que precisa..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                required
                maxLength={1000}
              />
            </div>

            {/* 🚀 NOVO CAMPO: TELEFONE DE CONTATO DO CLIENTE */}
            <div className="space-y-2 rounded-lg border p-4 bg-surface/50">
              <Label htmlFor="client-phone" className="flex items-center gap-1.5 text-sm font-semibold">
                <Phone size={16} className="text-navy" /> Seu Telefone / WhatsApp *
              </Label>
              <Input
                id="client-phone"
                type="tel"
                placeholder="(11) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(formatTelefone(e.target.value))}
                required
              />
              <p className="text-xs text-muted-foreground">
                Este número será compartilhado com o profissional para alinhar os detalhes do orçamento.
              </p>
            </div>

            {/* Structured Address */}
            <div className="space-y-3 rounded-lg border p-4">
              <Label className="flex items-center gap-1 text-base font-semibold">
                <MapPin size={16} /> Endereço do Serviço
              </Label>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="cep" className="text-xs">CEP *</Label>
                  <div className="relative">
                    <Input
                      id="cep"
                      placeholder="06460-000"
                      value={formatCep(cep)}
                      onChange={(e) => setCep(e.target.value)}
                      maxLength={9}
                      required
                    />
                    {cepLoading && (
                      <Loader2 size={14} className="absolute right-2 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="addr-number" className="text-xs">Número *</Label>
                  <Input
                    id="addr-number"
                    placeholder="905"
                    value={addressNumber}
                    onChange={(e) => setAddressNumber(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="addr-street" className="text-xs">Rua / Logradouro *</Label>
                <Input
                  id="addr-street"
                  placeholder="Av. Mackenzie"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="addr-complement" className="text-xs">Complemento</Label>
                  <Input
                    id="addr-complement"
                    placeholder="Apto 12, Bloco B"
                    value={complement}
                    onChange={(e) => setComplement(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="addr-neighborhood" className="text-xs">Bairro *</Label>
                  <Input
                    id="addr-neighborhood"
                    placeholder="Tamboré"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="addr-city" className="text-xs">Cidade *</Label>
                <Input
                  id="addr-city"
                  placeholder="Barueri - SP"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Data pretendida</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "dd/MM/yyyy") : "Selecione uma data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    disabled={(d) => d < new Date()}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <Button
              type="submit"
              className="w-full bg-navy hover:bg-navy-light text-primary-foreground"
              disabled={loading || !description.trim() || !isAddressValid || !isPhoneValid}
            >
              {loading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground" />
              ) : (
                <>
                  <Send size={16} className="mr-2" />
                  Enviar Solicitação
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BookingModal;
