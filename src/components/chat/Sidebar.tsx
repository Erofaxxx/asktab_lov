import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { MessageSquare, Plus, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { User as SupabaseUser } from "@supabase/supabase-js";
import { AccountDialog } from "./AccountDialog";

interface Chat {
  id: string;
  title: string;
  created_at: string;
}

interface SidebarProps {
  currentChatId: string | null;
  onChatSelect: (chatId: string) => void;
  onNewChat: () => void;
  refreshTrigger?: number;
  isCollapsed?: boolean;
}

export const Sidebar = ({ currentChatId, onChatSelect, onNewChat, refreshTrigger, isCollapsed = false }: SidebarProps) => {
  const [chats, setChats] = useState<Chat[]>([]);
  const [isChatsOpen, setIsChatsOpen] = useState(true);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [username, setUsername] = useState<string>("");
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadChats();
    loadUser();
  }, [refreshTrigger]);

  const loadUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
    
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle();
      
      if (profile) {
        setUsername(profile.username);
      }
    }
  };

  const loadChats = async () => {
    const { data, error } = await supabase
      .from("chats")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Error loading chats:", error);
      return;
    }

    setChats(data || []);
  };

  // Collapsed view - only show avatar (no border)
  if (isCollapsed) {
    return (
      <div className="w-14 bg-background flex flex-col h-full items-center py-4">
        <button 
          onClick={() => setAccountDialogOpen(true)}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-semibold hover:opacity-80 transition-opacity"
          title={username || user?.email || 'Пользователь'}
        >
          {username?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U'}
        </button>
        
        <AccountDialog open={accountDialogOpen} onOpenChange={setAccountDialogOpen} />
      </div>
    );
  }

  return (
    <div className="w-64 bg-background border-r border-border flex flex-col h-full">
      {/* User section */}
      <div className="p-4 border-b border-border">
        <button 
          onClick={() => setAccountDialogOpen(true)}
          className="flex items-center gap-3 mb-4 w-full hover:bg-muted/50 p-2 rounded-md transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-semibold">
            {username?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate text-left">
              {username || user?.email || 'Пользователь'}
            </p>
          </div>
        </button>
        
        <Button
          onClick={onNewChat}
          variant="outline"
          className="w-full justify-start text-sm"
        >
          <Plus className="mr-2 h-4 w-4" />
          Новый чат
        </Button>
      </div>

      {/* Chats section */}
      <div className="flex-1 overflow-y-auto">
        <button
          onClick={() => setIsChatsOpen(!isChatsOpen)}
          className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-sm font-medium text-foreground"
        >
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            <span>Чаты</span>
            <span className="text-muted-foreground">{chats.length}</span>
          </div>
          <ChevronRight className={`h-4 w-4 transition-transform ${isChatsOpen ? 'rotate-90' : ''}`} />
        </button>

        {isChatsOpen && (
          <div className="px-2 pb-2">
            {chats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => onChatSelect(chat.id)}
                className={`w-full text-left p-2 rounded-md mb-1 transition-colors text-sm ${
                  currentChatId === chat.id
                    ? "bg-muted text-foreground font-medium"
                    : "hover:bg-muted/50 text-muted-foreground"
                }`}
              >
                <span className="truncate block">{chat.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      
      <AccountDialog open={accountDialogOpen} onOpenChange={setAccountDialogOpen} />
    </div>
  );
};
