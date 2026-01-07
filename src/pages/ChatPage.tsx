import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/chat/Header";
import { Sidebar } from "@/components/chat/Sidebar";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { MessageInput } from "@/components/chat/MessageInput";
import { useToast } from "@/hooks/use-toast";
import { getEdgeFunctionErrorMessage } from "@/lib/edgeFunctionError";
import { User } from "@supabase/supabase-js";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  metadata?: {
    plots?: string[];
    code?: string;
    result_data?: any;
    modified_csv?: string;
    was_modified?: boolean;
    original_filename?: string;
  };
}

const ChatPage = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [hasAttachedFiles, setHasAttachedFiles] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/");
      } else {
        setUser(session.user);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setMessages([]);
        setCurrentChatId(null);
        navigate("/");
      } else if (session) {
        setUser(session.user);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (currentChatId) {
      loadMessages(currentChatId);
    }
  }, [currentChatId]);

  const loadMessages = async (chatId: string) => {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("chat_id", chatId)
      .order("timestamp", { ascending: true });

    if (error) {
      console.error("Error loading messages:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить сообщения",
        variant: "destructive",
      });
      return;
    }

    setMessages((data || []) as Message[]);
  };

  const createNewChat = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("chats")
      .insert({ user_id: user.id, title: "Новый чат" })
      .select()
      .single();

    if (error) {
      console.error("Error creating chat:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось создать новый чат",
        variant: "destructive",
      });
      return;
    }

    setCurrentChatId(data.id);
    setMessages([]);
    setRefreshTrigger(prev => prev + 1);
  };

  const updateChatTitle = async (chatId: string, firstMessage: string) => {
    const title = firstMessage.slice(0, 50) + (firstMessage.length > 50 ? "..." : "");
    await supabase
      .from("chats")
      .update({ title })
      .eq("id", chatId);
  };

  const sendMessage = async (content: string, fileIds?: string[]) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !user) {
      toast({
        title: "Ошибка авторизации",
        description: "Пожалуйста, перезагрузите страницу и войдите снова",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Все хорошо, выполняем анализ. Это может занять немного времени",
      className: "bg-green-500 text-white border-green-600",
    });

    let chatId = currentChatId;

    if (!chatId) {
      const { data, error } = await supabase
        .from("chats")
        .insert({ user_id: user.id, title: content.slice(0, 50) })
        .select()
        .single();

      if (error || !data) {
        toast({
          title: "Ошибка",
          description: "Не удалось создать чат",
          variant: "destructive",
        });
        return;
      }

      chatId = data.id;
      setCurrentChatId(chatId);
      setRefreshTrigger(prev => prev + 1);
    }

    const userMessage = {
      chat_id: chatId,
      user_id: user.id,
      role: "user" as const,
      content,
      timestamp: new Date().toISOString(),
    };

    const { data: savedUserMessage, error: userError } = await supabase
      .from("messages")
      .insert(userMessage)
      .select()
      .single();

    if (userError || !savedUserMessage) {
      toast({
        title: "Ошибка",
        description: "Не удалось отправить сообщение",
        variant: "destructive",
      });
      return;
    }

    setMessages((prev) => [...prev, savedUserMessage as Message]);

    if (messages.length === 0) {
      await updateChatTitle(chatId, content);
    }

    if (!fileIds || fileIds.length === 0) {
      toast({
        title: "Нужен файл",
        description: "Для анализа необходимо прикрепить CSV файл.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { data: { session: freshSession } } = await supabase.auth.getSession();
      if (!freshSession) {
        throw new Error("Сессия истекла. Пожалуйста, войдите снова.");
      }

      const { data, error } = await supabase.functions.invoke('chat-with-julius', {
        body: {
          message: content,
          chat_id: chatId,
          file_ids: fileIds,
        }
      });

      if (error) {
        console.error("Edge function error:", error);
        const errorMsg = await getEdgeFunctionErrorMessage(error);

        if (
          errorMsg.includes("JWT") ||
          errorMsg.includes("401") ||
          errorMsg.includes("Unauthorized")
        ) {
          throw new Error("Ошибка авторизации. Попробуйте перезагрузить страницу.");
        }

        throw new Error(errorMsg);
      }

      if (!data || !data.success) {
        throw new Error(data?.error || "Не удалось получить ответ от AI");
      }

      const assistantContent = data.response || "Анализ выполнен";
      const metadata: Message['metadata'] = {
        plots: data.plots || [],
        code: data.code,
        result_data: data.result_data,
        modified_csv: data.modified_csv || undefined,
        was_modified: data.was_modified || false,
        original_filename: data.original_filename || undefined,
      };

      const assistantMessage = {
        chat_id: chatId,
        user_id: user.id,
        role: "assistant" as const,
        content: assistantContent,
        timestamp: new Date().toISOString(),
        metadata: (metadata.plots && metadata.plots.length > 0) || 
                  metadata.code || 
                  metadata.modified_csv || 
                  metadata.result_data ? metadata : null,
      };

      const { data: savedAssistantMessage, error: assistantError } = await supabase
        .from("messages")
        .insert(assistantMessage)
        .select()
        .single();

      if (assistantError || !savedAssistantMessage) {
        throw new Error("Failed to save assistant message");
      }

      setMessages((prev) => [...prev, savedAssistantMessage as Message]);
    } catch (error: any) {
      console.error("Error:", error);
      
      let errorMessage = "Не удалось получить ответ от AI агента";
      
      if (error.message) {
        if (error.message.includes("timeout") || error.message.includes("истекло")) {
          errorMessage = "⏱️ Анализ занимает слишком много времени. Попробуйте уменьшить размер файла или упростить запрос.";
        } else if (error.message.includes("504") || error.message.includes("Gateway")) {
          errorMessage = "⏱️ Сервер обработки данных не успел ответить. Попробуйте с файлом поменьше.";
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({
        title: "Ошибка",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar
        currentChatId={currentChatId}
        onChatSelect={setCurrentChatId}
        onNewChat={createNewChat}
        refreshTrigger={refreshTrigger}
        isCollapsed={!isSidebarOpen}
      />
      
      <div className="flex-1 flex flex-col">
        <Header 
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} 
        />
        <ChatWindow 
          messages={messages} 
          isLoading={isLoading} 
          hasAttachedFiles={hasAttachedFiles}
          isFirstMessage={messages.length === 0}
        />
        <MessageInput 
          onSendMessage={sendMessage} 
          disabled={isLoading} 
          currentChatId={currentChatId}
          onFilesChange={setHasAttachedFiles}
        />
      </div>
    </div>
  );
};

export default ChatPage;
