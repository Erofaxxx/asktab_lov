import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Capabilities = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-3xl mx-auto">
        <Button
          variant="ghost"
          onClick={() => navigate("/chat")}
          className="mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Назад в чат
        </Button>

        <h1 className="text-3xl font-bold text-foreground mb-8">
          Что мы умеем?
        </h1>

        <div className="space-y-6 text-foreground">
          <p>
            <span>Сначала вы прикрепляете файл в формате </span>
            <button
              onClick={() => navigate("/help")}
              className="text-primary hover:underline font-medium"
            >
              CSV UTF-8
            </button>
          </p>

          <p>
            После этого вы можете попросить ИИ-агента рассчитать метрики на основе данных из таблицы, 
            построить графики, построить модель прогноза на основании данных, которые вы ему дали в таблице.
          </p>

          <div className="mt-8">
            <h2 className="text-2xl font-semibold mb-4">Чего мы пока не умеем?</h2>
            <p>
              Пока что мы не можем изменять данные самой таблицы, то есть вы даете инструменту таблицу, 
              на основании ее он считает те метрики, которые вам нужны и строит графики, прогнозы, 
              но инструмент не вносит никаких изменений в саму таблицу.
            </p>
          </div>

          <div className="mt-8 p-4 bg-secondary rounded-lg">
            <p>
              Если у вас происходит ошибка, напишите нам в чат поддержки, нам очень важно вам помочь:{" "}
              <a
                href="https://t.me/Ask_Tab"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline font-medium"
              >
                @Ask_Tab
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Capabilities;
