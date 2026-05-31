import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { User, Briefcase, Mail, Lock, UserPlus, LogIn, ArrowLeft } from "lucide-react";
import ServiFlowLogo from "@/components/ServiFlowLogo";

type UserRole = "cliente" | "profissional";

export default function Auth() {
  const [searchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(searchParams.get("mode") !== "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>("cliente");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate("/dashboard");
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            // Enviando os metadados exatamente mapeados em português para a trigger receber liso
            data: { full_name: fullName, user_role: selectedRole },
          },
        });
        if (error) throw error;
        
        toast({ 
          title: "Conta criada!", 
          description: "Preparando seu painel de controle..." 
        });

        // Pequeno atraso de 800ms antes de ir para o dashboard. 
        // Isso dá tempo ao banco de dados do Supabase para processar e terminar 
        // a inserção da trigger na tabela profiles, evitando que a primeira query do dashboard dê erro.
        setTimeout(() => {
          navigate("/dashboard");
        }, 800);
      }
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-navy items-center justify-center p-12">
        <div className="max-w-md text-primary-foreground space-y-6">
          <ServiFlowLogo size="lg" />
          <p className="text-lg opacity-80 leading-relaxed">
            Conectamos profissionais talentosos a clientes que precisam de serviços de qualidade. Simples, rápido e confiável.
          </p>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8">
          <div>
            <a href="/" className="inline-flex items-center gap-2 text-sm text-graphite hover:text-navy transition-colors mb-8">
              <ArrowLeft size={16} />
              Voltar ao início
            </a>
            <div className="flex justify-center mb-6 lg:hidden">
              <ServiFlowLogo size="md" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">
              {isLogin ? "Entrar na sua conta" : "Criar sua conta"}
            </h2>
            <p className="text-muted-foreground mt-1">
              {isLogin ? "Bem-vindo de volta!" : "Escolha seu perfil e comece agora"}
            </p>
          </div>

          {/* Role selection - only on signup */}
          {!isLogin && (
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setSelectedRole("cliente")}
                className={`relative flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-200 ${
                  selectedRole === "cliente"
                    ? "border-navy bg-navy/5 shadow-md"
                    : "border-border hover:border-graphite-light hover:bg-surface-hover"
                }`}
              >
                <div className={`p-3 rounded-full ${selectedRole === "cliente" ? "bg-navy text-primary-foreground" : "bg-muted text-graphite"}`}>
                  <User size={24} />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground">Quero Contratar</p>
                  <p className="text-xs text-muted-foreground mt-1">Encontre profissionais</p>
                </div>
                {selectedRole === "cliente" && (
                  <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-navy" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole("profissional")}
                className={`relative flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-200 ${
                  selectedRole === "profissional"
                    ? "border-navy bg-navy/5 shadow-md"
                    : "border-border hover:border-graphite-light hover:bg-surface-hover"
                }`}
              >
                <div className={`p-3 rounded-full ${selectedRole === "profissional" ? "bg-navy text-primary-foreground" : "bg-muted text-graphite"}`}>
                  <Briefcase size={24} />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground">Quero Trabalhar</p>
                  <p className="text-xs text-muted-foreground mt-1">Ofereça seus serviços</p>
                </div>
                {selectedRole === "profissional" && (
                  <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-navy" />
                )}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="fullName">Nome completo</Label>
                <div className="relative">
                  <UserPlus size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="fullName"
                    placeholder="Seu nome"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-10"
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                  minLength={6}
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full bg-navy hover:bg-navy-light text-primary-foreground" disabled={loading}>
              {loading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground" />
              ) : isLogin ? (
                <>
                  <LogIn size={16} />
                  Entrar
                </>
              ) : (
                <>
                  <UserPlus size={16} />
                  Criar conta
                </>
              )}
            </Button>
          </form>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm text-graphite hover:text-navy transition-colors"
            >
              {isLogin ? "Não tem conta? Cadastre-se" : "Já tem conta? Faça login"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
