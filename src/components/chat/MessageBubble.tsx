import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { useState } from "react";
import { ChevronDown, ChevronRight, Maximize2, Download } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { downloadFile } from "@/lib/fileUtils";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  metadata?: {
    plots?: string[];
    code?: string;
    result_data?: string;
    text_output?: string;
    modified_csv?: string;
    was_modified?: boolean;
    original_filename?: string;
  };
}

const MessageBubble = ({ role, content, timestamp, metadata }: MessageBubbleProps) => {
  const [isCodeOpen, setIsCodeOpen] = useState(false);

  const isUser = role === "user";

  const handleDownloadModifiedCsv = () => {
    if (metadata?.modified_csv) {
      const filename = metadata.original_filename 
        ? `modified_${metadata.original_filename}`
        : 'modified_data.csv';
      downloadFile(metadata.modified_csv, filename);
    }
  };

  const markdownComponents = {
    table: ({ node, ...props }: any) => (
      <div className="overflow-x-auto my-4 rounded-lg border border-border">
        <table className="min-w-full divide-y divide-border" {...props} />
      </div>
    ),
    thead: ({ node, ...props }: any) => (
      <thead className="bg-muted/50" {...props} />
    ),
    th: ({ node, ...props }: any) => (
      <th 
        className="px-4 py-2 text-left text-xs font-semibold text-foreground uppercase tracking-wider border-b border-border" 
        {...props} 
      />
    ),
    tbody: ({ node, ...props }: any) => (
      <tbody className="divide-y divide-border bg-background" {...props} />
    ),
    tr: ({ node, ...props }: any) => (
      <tr className="hover:bg-muted/30 transition-colors" {...props} />
    ),
    td: ({ node, ...props }: any) => (
      <td className="px-4 py-2 text-sm text-foreground" {...props} />
    ),
    h1: ({ node, ...props }: any) => (
      <h1 className="text-2xl font-bold text-foreground mt-6 mb-4" {...props} />
    ),
    h2: ({ node, ...props }: any) => (
      <h2 className="text-xl font-bold text-foreground mt-5 mb-3" {...props} />
    ),
    h3: ({ node, ...props }: any) => (
      <h3 className="text-lg font-semibold text-foreground mt-4 mb-2" {...props} />
    ),
    h4: ({ node, ...props }: any) => (
      <h4 className="text-base font-semibold text-foreground mt-3 mb-2" {...props} />
    ),
    ul: ({ node, ...props }: any) => (
      <ul className="list-disc list-inside space-y-1 my-3 text-foreground" {...props} />
    ),
    ol: ({ node, ...props }: any) => (
      <ol className="list-decimal list-inside space-y-1 my-3 text-foreground" {...props} />
    ),
    li: ({ node, ...props }: any) => (
      <li className="text-foreground" {...props} />
    ),
    p: ({ node, ...props }: any) => (
      <p className="my-2 text-foreground leading-relaxed" {...props} />
    ),
    code: ({ node, className, children, ...props }: any) => {
      const isInline = !className;
      return isInline ? (
        <code 
          className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs" 
          {...props}
        >
          {children}
        </code>
      ) : (
        <code 
          className={`block p-3 rounded-lg bg-muted/50 text-foreground font-mono text-xs overflow-x-auto border border-border ${className}`}
          {...props}
        >
          {children}
        </code>
      );
    },
    pre: ({ node, ...props }: any) => (
      <pre className="my-3 overflow-x-auto" {...props} />
    ),
    strong: ({ node, ...props }: any) => (
      <strong className="font-bold text-foreground" {...props} />
    ),
    em: ({ node, ...props }: any) => (
      <em className="italic text-foreground" {...props} />
    ),
    blockquote: ({ node, ...props }: any) => (
      <blockquote 
        className="border-l-4 border-primary pl-4 my-3 italic text-muted-foreground" 
        {...props} 
      />
    ),
    hr: ({ node, ...props }: any) => (
      <hr className="my-4 border-border" {...props} />
    ),
  };

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4`}>
      <div
        className={`max-w-[80%] rounded-lg p-4 ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground"
        }`}
      >
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap">{content}</p>
        ) : (
          <>
            {/* Show content only if no result_data to avoid duplication */}
            {!metadata?.result_data && (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeSanitize]}
                  components={markdownComponents}
                >
                  {content}
                </ReactMarkdown>
              </div>
            )}
          </>
        )}

        {!isUser && metadata?.text_output && (
          <div className="mt-3 bg-muted/50 rounded-lg p-3 text-sm font-mono whitespace-pre-wrap border border-border text-foreground">
            {metadata.text_output}
          </div>
        )}

        {!isUser && metadata?.result_data && typeof metadata.result_data === 'string' && (
          <div className="mt-3 prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeSanitize]}
              components={markdownComponents}
            >
              {metadata.result_data}
            </ReactMarkdown>
          </div>
        )}

        {/* Download button for modified CSV */}
        {!isUser && metadata?.was_modified && metadata?.modified_csv && (
          <div className="mt-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">📝 Файл был изменён</p>
                <p className="text-xs text-muted-foreground">Нажмите чтобы скачать новую версию</p>
              </div>
              <Button 
                onClick={handleDownloadModifiedCsv}
                size="sm"
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Скачать CSV
              </Button>
            </div>
          </div>
        )}

        {!isUser && metadata?.code && (
          <Collapsible open={isCodeOpen} onOpenChange={setIsCodeOpen} className="mt-3">
            <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-foreground hover:text-primary transition-colors">
              {isCodeOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              {isCodeOpen ? "Скрыть код" : "Показать сгенерированный код"}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <pre className="bg-muted/50 rounded-lg p-3 text-xs font-mono overflow-x-auto border border-border">
                <code className="text-foreground">{metadata.code}</code>
              </pre>
            </CollapsibleContent>
          </Collapsible>
        )}

        {!isUser && metadata?.plots && metadata.plots.length > 0 && (
          <div className="mt-3 space-y-2">
            {metadata.plots.map((plot, index) => (
              <Dialog key={index}>
                <DialogTrigger asChild>
                  <div className="relative group cursor-pointer">
                    <img
                      src={plot}
                      alt={`График ${index + 1}`}
                      className="rounded-lg border border-border w-full"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-lg flex items-center justify-center">
                      <Maximize2 className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                </DialogTrigger>
                <DialogContent className="max-w-[90vw] max-h-[90vh] p-2">
                  <img
                    src={plot}
                    alt={`График ${index + 1}`}
                    className="w-full h-full object-contain"
                  />
                </DialogContent>
              </Dialog>
            ))}
          </div>
        )}

        <p className="text-xs opacity-70 mt-2">
          {new Date(timestamp).toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </div>
    </div>
  );
};

export default MessageBubble;
