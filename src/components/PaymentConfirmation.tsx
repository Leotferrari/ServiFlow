import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

interface PaymentConfirmationProps {
  total: number;
  onComplete: () => void;
}

const PaymentConfirmation = ({ total, onComplete }: PaymentConfirmationProps) => {
  const [phase, setPhase] = useState<"processing" | "done">("processing");

  useEffect(() => {
    const timer = setTimeout(() => {
      setPhase("done");
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase === "done") {
      const timer = setTimeout(onComplete, 1500);
      return () => clearTimeout(timer);
    }
  }, [phase, onComplete]);

  return (
    <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/50 p-10 text-center space-y-4">
      {phase === "processing" ? (
        <>
          <div className="mx-auto w-16 h-16 rounded-full border-4 border-navy/20 border-t-navy animate-spin" />
          <h2 className="text-xl font-bold text-foreground">Processando Pagamento...</h2>
          <p className="text-muted-foreground">R$ {total.toFixed(2)}</p>
        </>
      ) : (
        <>
          <div className="mx-auto w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center animate-[scale-in_0.5s_ease-out]">
            <CheckCircle2 size={48} className="text-emerald-600" />
          </div>
          <h2 className="text-xl font-bold text-foreground">Pagamento Confirmado!</h2>
          <p className="text-lg font-semibold text-foreground">R$ {total.toFixed(2)}</p>
          <p className="text-sm text-muted-foreground">O profissional será notificado automaticamente.</p>
        </>
      )}
    </div>
  );
};

export default PaymentConfirmation;
