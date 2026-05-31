import ServiFlowLogo from "@/components/ServiFlowLogo";

const Footer = () => (
  <footer className="border-t py-10 bg-background">
    <div className="container flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-graphite-light">
      <ServiFlowLogo size="sm" />
      <span>© {new Date().getFullYear()} ServiFlow. Todos os direitos reservados.</span>
    </div>
  </footer>
);

export default Footer;
