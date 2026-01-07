import { useState, KeyboardEvent, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Paperclip, X, File, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";

interface MessageInputProps {
  onSendMessage: (message: string, fileIds?: string[]) => void;
  disabled: boolean;
  currentChatId: string | null;
  onFilesChange?: (hasFiles: boolean) => void;
}

interface UserFile {
  id: string;
  file_name: string;
  created_at: string;
  file_size: number;
}

export const MessageInput = ({ onSendMessage, disabled, currentChatId, onFilesChange }: MessageInputProps) => {
  const [message, setMessage] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectedExistingFileIds, setSelectedExistingFileIds] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [userFiles, setUserFiles] = useState<UserFile[]>([]);
  const [isFilesOpen, setIsFilesOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadUserFiles();
  }, [currentChatId]);

  useEffect(() => {
    const hasFiles = selectedFiles.length > 0 || selectedExistingFileIds.length > 0;
    onFilesChange?.(hasFiles);
  }, [selectedFiles, selectedExistingFileIds, onFilesChange]);

  const loadUserFiles = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("user_files")
      .select("id, file_name, created_at, file_size")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Error loading files:", error);
      return;
    }

    setUserFiles(data || []);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      // Now only single file is supported
      const file = files[0];

      // Check file type - support CSV and Excel formats
      const allowedExtensions = ['.csv', '.xlsx', '.xls', '.xlsm'];
      const fileExt = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      const isValidFile = allowedExtensions.includes(fileExt);

      if (!isValidFile) {
        toast({
          title: "Ошибка",
          description: `${file.name}: Можно загружать только CSV и Excel файлы (.csv, .xlsx, .xls, .xlsm)`,
          variant: "destructive",
        });
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        return;
      }

      if (file.size > 100 * 1024 * 1024) {
        toast({
          title: "Ошибка",
          description: `${file.name}: Размер файла не должен превышать 100 МБ`,
          variant: "destructive",
        });
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        return;
      }

      // Replace any existing file (single file mode)
      setSelectedFiles([file]);
      setSelectedExistingFileIds([]);
      setIsFilesOpen(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveFile = (index: number, isExisting: boolean) => {
    if (isExisting) {
      setSelectedExistingFileIds((prev) => prev.filter((_, i) => i !== index));
    } else {
      setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const uploadFile = async (file: File, userId: string) => {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `${userId}/${fileName}`;

    const { error: uploadError } = await supabase.storage.from("user-files").upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data: insertedFile, error: metadataError } = await supabase
      .from("user_files")
      .insert({
        user_id: userId,
        file_name: file.name,
        file_path: filePath,
        file_size: file.size,
        mime_type: file.type,
        chat_id: currentChatId,
      })
      .select()
      .single();

    if (metadataError) throw metadataError;

    return insertedFile.id;
  };

  const handleSelectExistingFile = (fileId: string) => {
    // Single file mode - replace any existing selection
    setSelectedExistingFileIds([fileId]);
    setSelectedFiles([]);
    setIsFilesOpen(false);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const handleSend = async () => {
    const hasFiles = selectedFiles.length > 0 || selectedExistingFileIds.length > 0;
    if (!message.trim() && !hasFiles) return;
    if (disabled || isUploading) return;

    const fileIdsToSend: string[] = [...selectedExistingFileIds];

    // Upload new files if selected
    if (selectedFiles.length > 0) {
      setIsUploading(true);
      try {
        // Check session validity before upload
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          toast({
            title: "Ошибка авторизации",
            description: "Необходимо войти в систему. Попробуйте перезагрузить страницу.",
            variant: "destructive",
          });
          setIsUploading(false);
          return;
        }

        const user = session.user;

        for (const file of selectedFiles) {
          const uploadedFileId = await uploadFile(file, user.id);
          fileIdsToSend.push(uploadedFileId);
          setSelectedExistingFileIds((prev) => [...prev, uploadedFileId]);
        }

        setSelectedFiles([]);
        await loadUserFiles();
      } catch (error) {
        console.error("Upload error:", error);
        toast({
          title: "Ошибка",
          description: "Не удалось загрузить файлы",
          variant: "destructive",
        });
        return;
      } finally {
        setIsUploading(false);
      }
    }

    onSendMessage(message, fileIdsToSend.length > 0 ? fileIdsToSend : undefined);
    setMessage("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const totalFiles = selectedFiles.length + selectedExistingFileIds.length;
  const existingFileNames = selectedExistingFileIds.map(
    (id) => userFiles.find((f) => f.id === id)?.file_name || "Файл",
  );

  return (
    <div className="p-4 bg-background">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col bg-muted/50 rounded-2xl px-3 py-2 border border-border">
          {/* Files inside the input */}
          {totalFiles > 0 && (
            <div className="flex flex-col gap-2 mb-2 pb-2 border-b border-border/50">
              <span className="text-xs text-muted-foreground">Файл прикреплен</span>
              <div className="flex flex-wrap gap-1">
                {selectedFiles.map((file, idx) => (
                  <div
                    key={`new-${idx}`}
                    className="inline-flex items-center gap-1 h-7 px-2 py-1 text-xs rounded-md bg-secondary text-secondary-foreground"
                  >
                    <File className="h-3 w-3" />
                    <span className="max-w-[100px] truncate">{file.name}</span>
                    <button
                      className="ml-1 hover:text-destructive transition-colors"
                      onClick={() => handleRemoveFile(idx, false)}
                      aria-label="Remove file"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {selectedExistingFileIds.map((fileId, idx) => (
                  <div
                    key={`existing-${fileId}`}
                    className="inline-flex items-center gap-1 h-7 px-2 py-1 text-xs rounded-md bg-secondary text-secondary-foreground"
                  >
                    <File className="h-3 w-3" />
                    <span className="max-w-[100px] truncate">{existingFileNames[idx]}</span>
                    <button
                      className="ml-1 hover:text-destructive transition-colors"
                      onClick={() => handleRemoveFile(idx, true)}
                      aria-label="Remove file"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Popover open={isFilesOpen} onOpenChange={setIsFilesOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="flex-shrink-0 h-10 w-10 rounded-full hover:bg-muted"
                  disabled={disabled}
                >
                  <Paperclip className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="start">
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-2">Загрузить файл</h4>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileSelect}
                      className="hidden"
                      accept=".csv,.xlsx,.xls,.xlsm"
                      id="file-upload"
                    />
                    <label htmlFor="file-upload">
                      <Button variant="outline" className="w-full cursor-pointer" asChild>
                        <span>
                          <Upload className="h-4 w-4 mr-2" />
                          Выбрать файлы
                        </span>
                      </Button>
                    </label>
                  </div>

                  {userFiles.length > 0 && (
                    <div>
                      <h4 className="font-medium mb-2">Мои файлы</h4>
                      <ScrollArea className="h-48">
                        <div className="space-y-1">
                          {userFiles.map((file) => (
                            <Button
                              key={file.id}
                              variant={selectedExistingFileIds.includes(file.id) ? "secondary" : "ghost"}
                              className="w-full justify-start text-left h-auto py-2"
                              onClick={() => handleSelectExistingFile(file.id)}
                            >
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{file.file_name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {formatFileSize(file.file_size)} • {new Date(file.created_at).toLocaleDateString()}
                                </p>
                              </div>
                            </Button>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Введите сообщение..."
              className="flex-1 bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground py-2"
              disabled={disabled}
            />

            <Button
              onClick={handleSend}
              disabled={disabled || isUploading || (!message.trim() && totalFiles === 0)}
              size="icon"
              className="flex-shrink-0 h-10 w-10 rounded-full"
            >
              <Send className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
