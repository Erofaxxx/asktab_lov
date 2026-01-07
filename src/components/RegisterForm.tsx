import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Eye, EyeOff } from "lucide-react";

export const RegisterForm = () => {
  const [username, setUsername] = useState("");
  const [telegramUsername, setTelegramUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username.trim() || !password) {
      toast({
        title: "Ошибка",
        description: "Пожалуйста, заполните логин и пароль",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Ошибка",
        description: "Пароль должен содержать минимум 6 символов",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Check if username already exists
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('username')
        .eq('username', username)
        .maybeSingle();

      if (existingProfile) {
        toast({
          title: "Ошибка регистрации",
          description: "Этот логин уже занят",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Create a temporary email for the user (since we're using username-based auth)
      const tempEmail = `${username}@temp.local`;

      const { error: signUpError } = await supabase.auth.signUp({
        email: tempEmail,
        password: password,
        options: {
          data: {
            username: username,
            telegram_username: telegramUsername.trim() || null,
          },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (signUpError) {
        toast({
          title: "Ошибка регистрации",
          description: signUpError.message,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      toast({
        title: "Успешно!",
        description: "Аккаунт создан. Добро пожаловать!",
      });
      
      navigate("/");
    } catch (error) {
      toast({
        title: "Ошибка",
        description: "Произошла непредвиденная ошибка",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleRegister} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="register-username" className="text-sm font-medium">
          Логин
        </Label>
        <Input
          id="register-username"
          type="text"
          placeholder="Придумайте логин"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={isLoading}
          className="h-11 transition-all focus:shadow-[var(--shadow-glow)]"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="register-telegram" className="text-sm font-medium">
          Ник в Telegram (опционально, для связи)
        </Label>
        <Input
          id="register-telegram"
          type="text"
          placeholder="Ваш ник в Telegram (например, @username)"
          value={telegramUsername}
          onChange={(e) => setTelegramUsername(e.target.value)}
          disabled={isLoading}
          className="h-11 transition-all focus:shadow-[var(--shadow-glow)]"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="register-password" className="text-sm font-medium">
          Пароль
        </Label>
        <div className="relative">
          <Input
            id="register-password"
            type={showPassword ? "text" : "password"}
            placeholder="Придумайте пароль (минимум 6 символов)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            className="h-11 pr-10 transition-all focus:shadow-[var(--shadow-glow)]"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            disabled={isLoading}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
      <Button 
        type="submit" 
        className="w-full h-11 font-medium bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all shadow-[var(--shadow-elegant)] hover:shadow-[var(--shadow-glow)]"
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Регистрация...
          </>
        ) : (
          "Создать аккаунт"
        )}
      </Button>
    </form>
  );
};
