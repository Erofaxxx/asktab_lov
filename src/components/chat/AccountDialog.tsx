import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { getEdgeFunctionErrorMessage } from "@/lib/edgeFunctionError";
import { Loader2, AlertTriangle, LogOut, Trash2 } from "lucide-react";

interface AccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AccountDialog = ({ open, onOpenChange }: AccountDialogProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPromoCode, setShowPromoCode] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [isSavingPromo, setIsSavingPromo] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      // Clear local session data first
      localStorage.removeItem('supabase.auth.token');
      
      // Sign out from Supabase
      const { error } = await supabase.auth.signOut();
      
      if (error) {
        console.error("Logout error:", error);
        // Continue anyway - force logout
      }
      
      toast({
        title: "Вы вышли из системы",
        description: "До скорой встречи!",
      });
      
      onOpenChange(false);
      
      // Small delay to ensure state updates
      setTimeout(() => {
        navigate("/");
      }, 100);
    } catch (error) {
      console.error("Unexpected logout error:", error);
      // Force navigation even on error
      onOpenChange(false);
      navigate("/");
    }
  };

  const handleDeleteAccount = async () => {
    if (!username.trim() || !password) {
      toast({
        title: "Ошибка",
        description: "Пожалуйста, заполните все поля",
        variant: "destructive",
      });
      return;
    }

    setIsDeleting(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast({
          title: "Ошибка",
          description: "Сессия не найдена",
          variant: "destructive",
        });
        setIsDeleting(false);
        return;
      }

      // Call Edge Function to delete user account
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { username, password },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error || data?.error) {
        const msg = data?.error || (await getEdgeFunctionErrorMessage(error));
        toast({
          title: "Ошибка",
          description: msg || "Не удалось удалить аккаунт",
          variant: "destructive",
        });
        setIsDeleting(false);
        return;
      }

      toast({
        title: "Аккаунт удалён",
        description: "Ваш аккаунт и все данные были полностью удалены",
      });

      onOpenChange(false);
      navigate("/");
    } catch (error) {
      console.error("Error deleting account:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить аккаунт",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePlanClick = () => {
    toast({
      title: "Тарифный план",
      description: "Пока что все наши услуги бесплатные, пользуйтесь на здоровье)",
    });
  };

  const handlePromoCodeSave = async () => {
    if (!promoCode.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите промокод",
        variant: "destructive",
      });
      return;
    }

    setIsSavingPromo(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Ошибка",
          description: "Пользователь не найден",
          variant: "destructive",
        });
        setIsSavingPromo(false);
        return;
      }

      // Update promo code in profiles table
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ promo_code: promoCode.trim() })
        .eq('id', user.id);

      if (profileError) throw profileError;

      // Update user metadata to make promo code visible in Lovable Cloud dashboard
      const { error: metadataError } = await supabase.auth.updateUser({
        data: { 
          promo_code: promoCode.trim()
        }
      });

      if (metadataError) throw metadataError;

      toast({
        title: "Промокод сохранён",
        description: "Ваш промокод успешно применён",
      });

      setShowPromoCode(false);
      setPromoCode("");
    } catch (error) {
      console.error("Error saving promo code:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось сохранить промокод",
        variant: "destructive",
      });
    } finally {
      setIsSavingPromo(false);
    }
  };

  const handleClose = () => {
    setUsername("");
    setPassword("");
    setShowDeleteConfirm(false);
    setShowPromoCode(false);
    setPromoCode("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Настройки</DialogTitle>
        </DialogHeader>

        {!showDeleteConfirm && !showPromoCode ? (
          <div className="flex flex-col gap-3 py-4">
            <Button
              variant="outline"
              className="justify-start gap-2"
              onClick={handlePlanClick}
            >
              Выбрать тарифный план
            </Button>
            <Button
              variant="outline"
              className="justify-start gap-2"
              onClick={() => setShowPromoCode(true)}
            >
              Ввести промокод
            </Button>
            <Button
              variant="outline"
              className="justify-start gap-2"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              Выйти из аккаунта
            </Button>
            <Button
              variant="outline"
              className="justify-start gap-2 text-destructive hover:text-destructive"
              onClick={() => setShowDeleteConfirm(true)}
            >
              <Trash2 className="h-4 w-4" />
              Удалить аккаунт
            </Button>
          </div>
        ) : showPromoCode ? (
          <div className="flex flex-col gap-4 py-4">
            <p className="text-sm text-muted-foreground">
              Введите промокод для активации специальных предложений:
            </p>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="promo-code">Промокод</Label>
                <Input
                  id="promo-code"
                  type="text"
                  placeholder="Введите промокод"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  disabled={isSavingPromo}
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setShowPromoCode(false); setPromoCode(""); }} disabled={isSavingPromo}>
                Назад
              </Button>
              <Button onClick={handlePromoCodeSave} disabled={isSavingPromo}>
                {isSavingPromo ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Сохранение...
                  </>
                ) : (
                  "Применить"
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-4">
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <span className="font-medium">Удаление аккаунта</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Это действие необратимо. Все ваши данные, чаты и файлы будут удалены.
              Для подтверждения введите свой логин и пароль:
            </p>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="delete-username">Логин</Label>
                <Input
                  id="delete-username"
                  type="text"
                  placeholder="Введите логин"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isDeleting}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="delete-password">Пароль</Label>
                <Input
                  id="delete-password"
                  type="password"
                  placeholder="Введите пароль"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isDeleting}
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>
                Назад
              </Button>
              <Button variant="destructive" onClick={handleDeleteAccount} disabled={isDeleting}>
                {isDeleting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Удаление...
                  </>
                ) : (
                  "Удалить аккаунт"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
