import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { TrendingUp, ArrowRight } from "lucide-react";

const Landing = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate("/chat");
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Only redirect on login/token refresh, not on signout
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        if (session) {
          navigate("/chat");
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-6 w-6 text-primary" />
          <span className="text-xl font-semibold text-foreground">Ask Tab</span>
        </div>
        <nav className="flex items-center gap-6">
          <button className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">
            О нас
          </button>
          <button className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">
            Для бизнеса
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/auth")}
          >
            Войти
          </Button>
        </nav>
      </header>

      {/* Hero Section */}
      <main className="flex flex-col items-center px-6 pt-16 pb-8">
        {/* Slogan */}
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-center text-foreground max-w-3xl mb-3">
          ИИ для Excel и больших таблиц
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground text-center max-w-2xl mb-6">
          Держите бизнес под контролем и не тратьте время на рутину
        </p>

        {/* CTA Button */}
        <Button
          size="lg"
          className="rounded-full px-8 py-6 text-lg font-medium mb-12"
          onClick={() => navigate("/auth")}
        >
          Попробовать бесплатно
          <ArrowRight className="ml-2 h-5 w-5" />
        </Button>

        {/* Feature Buttons */}
        <div className="flex flex-wrap justify-center gap-4">
          <Button variant="secondary" size="lg" className="rounded-lg px-6">
            Рассчитать метрики
          </Button>
          <Button variant="secondary" size="lg" className="rounded-lg px-6">
            Построить графики
          </Button>
          <Button variant="secondary" size="lg" className="rounded-lg px-6">
            Прогнозы
          </Button>
          <Button variant="secondary" size="lg" className="rounded-lg px-6">
            Личный помощник
          </Button>
        </div>
      </main>
    </div>
  );
};

export default Landing;
