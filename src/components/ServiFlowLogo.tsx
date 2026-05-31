import logoImg from "@/assets/serviflow-logo.png";

interface ServiFlowLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  grayscale?: boolean;
}

const sizes = {
  sm: { icon: 24, text: "text-base" },
  md: { icon: 36, text: "text-xl" },
  lg: { icon: 48, text: "text-2xl" },
};

const ServiFlowLogo = ({ size = "sm", showText = true, grayscale = false }: ServiFlowLogoProps) => {
  const s = sizes[size];
  return (
    <div className="flex items-center gap-2">
      <img
        src={logoImg}
        alt="ServiFlow"
        width={s.icon}
        height={s.icon}
        className={grayscale ? "grayscale opacity-70" : ""}
      />
      {showText && (
        <span className={`font-bold tracking-tight ${s.text}`}>
          <span className="text-graphite">Servi</span>
          <span className="text-navy">Flow</span>
        </span>
      )}
    </div>
  );
};

export default ServiFlowLogo;
