import { DollarSign, FileText, Clock, Package, Percent } from "lucide-react";
import ServiFlowLogo from "@/components/ServiFlowLogo";

interface InvoiceItem {
  name: string;
  price: number;
}

interface InvoiceSummaryProps {
  professionalName: string;
  hourlyRate: number;
  hoursWorked: number;
  acceptedItems: InvoiceItem[];
  platformFeePercent?: number;
}

const InvoiceSummary = ({
  professionalName,
  hourlyRate,
  hoursWorked,
  acceptedItems,
  platformFeePercent = 10,
}: InvoiceSummaryProps) => {
  const laborTotal = hourlyRate * hoursWorked;
  const materialsTotal = acceptedItems.reduce((sum, i) => sum + i.price, 0);
  const subtotal = laborTotal + materialsTotal;
  const platformFee = subtotal * (platformFeePercent / 100);
  const grandTotal = subtotal + platformFee;

  return (
    <div className="rounded-xl border-2 border-navy/20 bg-card p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground flex items-center gap-2 text-lg">
          <FileText size={20} /> Fatura do Serviço
        </h3>
        <ServiFlowLogo size="sm" grayscale />
      </div>

      <div className="text-sm text-muted-foreground">
        Profissional: <span className="font-medium text-foreground">{professionalName}</span>
      </div>

      <div className="border-t" />

      {/* Labor */}
      {hoursWorked > 0 && hourlyRate > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground flex items-center gap-2">
            <Clock size={14} /> Mão de Obra
          </p>
          <div className="flex justify-between text-sm text-muted-foreground pl-6">
            <span>{hoursWorked}h × R$ {hourlyRate.toFixed(2)}</span>
            <span className="font-medium text-foreground">R$ {laborTotal.toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Materials */}
      {acceptedItems.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground flex items-center gap-2">
            <Package size={14} /> Materiais ({acceptedItems.length})
          </p>
          {acceptedItems.map((item, i) => (
            <div key={i} className="flex justify-between text-sm text-muted-foreground pl-6">
              <span className="truncate mr-4">{item.name}</span>
              <span className="font-medium text-foreground shrink-0">R$ {item.price.toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="border-t" />

      {/* Subtotal */}
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>Subtotal</span>
        <span className="text-foreground">R$ {subtotal.toFixed(2)}</span>
      </div>

      {/* Platform fee */}
      <div className="flex justify-between text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Percent size={12} /> Taxa da plataforma ({platformFeePercent}%)
        </span>
        <span className="text-foreground">R$ {platformFee.toFixed(2)}</span>
      </div>

      <div className="border-t" />

      {/* Grand total */}
      <div className="flex justify-between font-bold text-foreground text-lg">
        <span className="flex items-center gap-2">
          <DollarSign size={18} /> Total
        </span>
        <span>R$ {grandTotal.toFixed(2)}</span>
      </div>
    </div>
  );
};

export default InvoiceSummary;
