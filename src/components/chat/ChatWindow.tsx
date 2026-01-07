import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import MessageBubble from "./MessageBubble";
import { Loader2, FileQuestion, Sparkles } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  metadata?: {
    plots?: string[];
    code?: string;
    result_data?: any;
  };
}

interface ChatWindowProps {
  messages: Message[];
  isLoading: boolean;
  hasAttachedFiles: boolean;
  isFirstMessage: boolean;
}

export const ChatWindow = ({ messages, isLoading, hasAttachedFiles, isFirstMessage }: ChatWindowProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-background">
      {messages.length === 0 && !hasAttachedFiles ? (
        <div className="flex items-center justify-center h-full">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-semibold mb-6 text-foreground">
              Сначала прикрепите CSV файл в формате UTF-8 и попросите рассчитать нужные метрики
            </h2>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => navigate("/help")}
                className="flex items-center gap-2 px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-foreground"
              >
                <FileQuestion className="h-5 w-5 text-primary" />
                <span>Как загрузить Excel в формате UTF-8</span>
              </button>
              <button
                onClick={() => navigate("/capabilities")}
                className="flex items-center gap-2 px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-foreground"
              >
                <Sparkles className="h-5 w-5 text-primary" />
                <span>Что умеет делать наш ИИ-аналитик?</span>
              </button>
            </div>
          </div>
        </div>
      ) : messages.length === 0 && hasAttachedFiles && isFirstMessage ? (
        <div className="flex items-center justify-center h-full">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-xl font-medium text-foreground leading-relaxed">
              Когда загрузите таблицу и отправите запрос, может быть небольшая задержка, не обновляйте страницу, просто
              подождите!
            </h2>
          </div>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto">
          {messages.map((message) => (
            <MessageBubble
              key={message.id}
              role={message.role}
              content={message.content}
              timestamp={message.timestamp}
              metadata={message.metadata}
            />
          ))}
          {isLoading && (
            <div className="flex justify-start mb-4">
              <div className="bg-secondary rounded-2xl px-4 py-3">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      )}
    </div>
  );
};
