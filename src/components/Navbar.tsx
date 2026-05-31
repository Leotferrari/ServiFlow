import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Megaphone, LogIn, Menu, X, LogOut, LayoutDashboard, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import ServiFlowLogo from "@/components/ServiFlowLogo";
import UserAvatar from "@/components/UserAvatar";

const navLinks = [
  { label: "Buscar Profissionais", href: "/servicos", icon: Search },
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { session, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b">
      <div className="container flex items-center justify-between h-16">
        <Link to="/">
          <ServiFlowLogo size="sm" />
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-graphite hover:text-navy transition-colors rounded-lg hover:bg-surface-hover"
            >
              <link.icon size={16} />
              {link.label}
            </Link>
          ))}
          <Link
            to={session && profile?.user_role === "profissional" ? "/dashboard" : "/auth?mode=signup"}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-graphite hover:text-navy transition-colors rounded-lg hover:bg-surface-hover"
          >
            <Megaphone size={16} />
            Anunciar Serviço
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {session ? (
            <>
              <Link to="/dashboard">
                <Button variant="ghost" size="sm" className="text-graphite hover:text-navy gap-2">
                  <UserAvatar
                    avatarUrl={profile?.avatar_url}
                    fullName={profile?.full_name || ""}
                    size="sm"
                  />
                  <span className="max-w-[120px] truncate">{profile?.full_name || "Dashboard"}</span>
                </Button>
              </Link>
              <Link to="/settings">
                <Button variant="ghost" size="icon" className="text-graphite hover:text-navy h-8 w-8">
                  <Settings size={16} />
                </Button>
              </Link>
              <Button variant="ghost" size="sm" className="text-graphite hover:text-destructive" onClick={handleSignOut}>
                <LogOut size={16} />
              </Button>
            </>
          ) : (
            <>
              <Link to="/auth">
                <Button variant="ghost" size="sm" className="text-graphite hover:text-navy">
                  Entrar
                </Button>
              </Link>
              <Link to="/auth?mode=signup">
                <Button size="sm" className="bg-navy hover:bg-navy-light text-primary-foreground">
                  <LogIn size={16} className="mr-1.5" />
                  Cadastrar
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 text-graphite hover:text-navy transition-colors"
          aria-label="Menu"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t bg-background animate-in slide-in-from-top-2 duration-200">
          <nav className="container py-4 flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-graphite hover:text-navy rounded-lg hover:bg-surface-hover transition-colors"
                onClick={() => setMobileOpen(false)}
              >
                <link.icon size={18} />
                {link.label}
              </Link>
            ))}
            <div className="border-t mt-2 pt-3 flex flex-col gap-2 px-4">
              {session ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" size="sm" className="w-full justify-center gap-2">
                      <LayoutDashboard size={16} />
                      Dashboard
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full justify-center text-destructive"
                    onClick={() => { handleSignOut(); setMobileOpen(false); }}
                  >
                    <LogOut size={16} className="mr-1.5" />
                    Sair
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/auth" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" size="sm" className="w-full justify-center">
                      Entrar
                    </Button>
                  </Link>
                  <Link to="/auth?mode=signup" onClick={() => setMobileOpen(false)}>
                    <Button size="sm" className="w-full justify-center bg-navy hover:bg-navy-light text-primary-foreground">
                      <LogIn size={16} className="mr-1.5" />
                      Cadastrar
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Navbar;
