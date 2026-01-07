import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import tableExample from "@/assets/table-example.png";

const Help = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl mx-auto px-4 py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/chat")}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Вернуться к чату
        </Button>

        <div className="space-y-8">
          {/* Support contact in top right */}
          <div className="flex justify-end mb-4">
            <p className="text-sm text-muted-foreground">
              По всем вопросам:{" "}
              <a
                href="https://t.me/Ask_Tab"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:text-primary/80 font-medium underline underline-offset-4"
              >
                @Ask_Tab
              </a>
            </p>
          </div>

          <div>
            <h1 className="text-3xl font-bold text-foreground mb-6">
              Подсказки по работе с A.T.
            </h1>

            <div className="space-y-4 text-foreground">
              <div className="p-4 bg-card border border-border rounded-lg">
                <p className="font-medium mb-2">1) Обязательное прикрепление файла</p>
                <p>
                  Для того, чтобы отправить запрос, нужно обязательно прикрепить файл, без файла запрос не отправится
                </p>
              </div>

              <div className="p-4 bg-card border border-border rounded-lg">
                <p className="font-medium mb-2">2) Формат файлов</p>
                <p>
                  Отправлять запрос можно только вместе с файлом в формате CSV
                  UTF-8 (разделитель-запятая) (.csv) - То есть не просто CSV, а
                  именно в таком формате
                </p>
              </div>

              <div className="p-4 bg-card border border-border rounded-lg">
                <p className="font-medium mb-2">3) Пользователям Mac</p>
                <p>
                  На Mac при скачивании в формате CSV он автоматически
                  скачивается, как правило, в UTF-8
                </p>
              </div>

              <div className="p-4 bg-card border border-border rounded-lg">
                <p className="font-medium mb-2">4) Пользователям Windows</p>
                <p>
                  Если у вас устройство Windows, тогда автоматически он
                  скачается НЕ в том формате, выберите UTF-8
                  (разделитель-запятая)
                </p>
              </div>

              <div className="p-4 bg-card border border-border rounded-lg">
                <p className="font-medium mb-2">5) Частая ошибка на Windows</p>
                <p>
                  Если вы работаете на Windows, часто при выборе можно допустить
                  ошибку, выбрав формат "текст Macintosh CSV". Вам же нужен
                  формат разделитель-запятая.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-border">
            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-foreground">
                • Чтобы ИИ-агент верно рассчитал нужные метрики, первый
                заголовок столбца должен быть в первом левом верхнем углу
                таблицы (то есть лучше не допускать отступов)
              </p>
            </div>

            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-foreground">
                • Важно, чтобы названия столбцов соответствовали данным, чтобы
                при запросе не произошло путаницы.
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-4">
            <p className="text-foreground font-medium">
              Вот так примерно должна выглядеть ваша таблица (текст может быть
              на русском, система его спокойно распознает)
            </p>
            <div className="border border-border rounded-lg overflow-hidden">
              <img
                src={tableExample}
                alt="Пример таблицы"
                className="w-full h-auto"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-border text-center">
            <p className="text-muted-foreground mb-2">
              Если у вас остались вопросы, можете написать в наш аккаунт
              поддержки в Telegram:
            </p>
            <a
              href="https://t.me/Ask_Tab"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:text-primary/80 font-medium underline underline-offset-4"
            >
              @Ask_Tab
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Help;
