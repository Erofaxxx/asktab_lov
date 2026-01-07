import { Button } from "@/components/ui/button";
import { Menu, FileText, FileQuestion, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface HeaderProps {
  onToggleSidebar: () => void;
}

export const Header = ({ onToggleSidebar }: HeaderProps) => {
  const navigate = useNavigate();

  return (
    <header className="h-14 border-b border-border bg-card flex items-center px-4">
      {/* Left section */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleSidebar}
          className="text-foreground"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <h1 className="text-lg font-semibold text-foreground">Ask Tab</h1>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Right section */}
      <div className="flex items-center gap-3">
        <a
          href="https://t.me/Ask_Tab"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Напишите нам: <span className="text-primary">@Ask_Tab</span>
        </a>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground gap-1.5"
          onClick={() => navigate("/capabilities")}
          title="Что умеет делать ИИ"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline text-xs">Что мы умеем?</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground gap-1.5"
          onClick={() => navigate("/help")}
          title="Подсказки"
        >
          <FileQuestion className="h-4 w-4" />
          <span className="hidden sm:inline text-xs">Подсказки</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground"
          onClick={() => navigate("/my-files")}
          title="Мои файлы"
        >
          <FileText className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
};
