import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const API_BASE_URL = 'https://server.asktab.ru';

// Function to convert Windows-1251 to UTF-8
function convertToUtf8(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  
  let isUtf8 = true;
  for (let i = 0; i < bytes.length && i < 1000; i++) {
    if (bytes[i] > 127) {
      if ((bytes[i] & 0xE0) === 0xC0) {
        if (i + 1 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80) {
          isUtf8 = false;
          break;
        }
        i++;
      } else if ((bytes[i] & 0xF0) === 0xE0) {
        if (i + 2 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80 || (bytes[i + 2] & 0xC0) !== 0x80) {
          isUtf8 = false;
          break;
        }
        i += 2;
      } else {
        isUtf8 = false;
        break;
      }
    }
  }
  
  if (isUtf8) {
    return new TextDecoder('utf-8').decode(buffer);
  }
  
  const win1251Decoder = new TextDecoder('windows-1251');
  return win1251Decoder.decode(buffer);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, chat_id, file_ids } = await req.json();

    // Initialize Supabase client with service role for file access
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let csvFile: File | null = null;
    let originalFilename = 'data.csv';
    let chatHistory: any[] = [];

    // Get chat history if chat_id exists
    if (chat_id) {
      const { data: historyData } = await supabase
        .from('messages')
        .select('role, content, metadata')
        .eq('chat_id', chat_id)
        .order('timestamp', { ascending: true })
        .limit(10);

      if (historyData && historyData.length > 0) {
        chatHistory = historyData
          .filter(msg => msg.role === 'user' || msg.role === 'assistant')
          .map(msg => ({
            query: msg.role === 'user' ? msg.content : '',
            success: msg.role === 'assistant',
            text_output: msg.role === 'assistant' ? msg.content : '',
            result_data: msg.metadata?.result_data || null,
          }))
          .filter(msg => msg.query || msg.text_output);
      }
    }

    // Download file from storage - now only single file
    if (file_ids && Array.isArray(file_ids) && file_ids.length > 0) {
      // Take only the first file
      const fileId = file_ids[0];
      
      const { data: fileMetadata, error: metadataError } = await supabase
        .from('user_files')
        .select('*')
        .eq('id', fileId)
        .single();

      if (metadataError || !fileMetadata) {
        console.error('Error fetching file metadata:', metadataError);
        return new Response(
          JSON.stringify({ success: false, error: 'Файл не найден' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      originalFilename = fileMetadata.file_name;
      const fileExtension = originalFilename.slice(originalFilename.lastIndexOf('.')).toLowerCase();
      const isExcelFile = ['.xlsx', '.xls', '.xlsm'].includes(fileExtension);

      const { data: fileData, error: downloadError } = await supabase.storage
        .from('user-files')
        .download(fileMetadata.file_path);

      if (downloadError || !fileData) {
        console.error('Error downloading file:', downloadError);
        return new Response(
          JSON.stringify({ success: false, error: 'Не удалось загрузить файл' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // For Excel files, send as-is (binary). For CSV, convert encoding if needed.
      if (isExcelFile) {
        const mimeTypes: Record<string, string> = {
          '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          '.xls': 'application/vnd.ms-excel',
          '.xlsm': 'application/vnd.ms-excel.sheet.macroEnabled.12',
        };
        csvFile = new File([fileData], originalFilename, {
          type: mimeTypes[fileExtension] || 'application/octet-stream',
        });
        console.log(`Excel file ${originalFilename} prepared as binary`);
      } else {
        // CSV file - convert to UTF-8 if needed
        const arrayBuffer = await fileData.arrayBuffer();
        const utf8Content = convertToUtf8(arrayBuffer);
        const utf8Blob = new Blob([utf8Content], { type: 'text/csv; charset=utf-8' });
        csvFile = new File([utf8Blob], originalFilename, {
          type: 'text/csv',
        });
        console.log(`CSV file ${originalFilename} converted to UTF-8`);
      }
    }

    // API requires a file
    if (!csvFile) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Для анализа необходимо прикрепить CSV файл' 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Prepare FormData for new API
    const formData = new FormData();
    formData.append('file', csvFile);
    
    // Add query (empty string for auto-cleanup)
    if (message) {
      formData.append('query', message);
    }

    if (chatHistory.length > 0) {
      formData.append('chat_history', JSON.stringify(chatHistory));
    }

    console.log(`Sending request to ${API_BASE_URL}/api/analyze...`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000); // 180s timeout

    let apiResponse: Response;
    try {
      apiResponse = await fetch(`${API_BASE_URL}/api/analyze`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError instanceof DOMException && fetchError.name === 'AbortError') {
        console.error('API request timed out');
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Время ожидания ответа от AI закончилось. Попробуйте уменьшить размер файла или упростить запрос.',
          }),
          { status: 504, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      console.error('API fetch error:', fetchError);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Ошибка при обращении к AI-сервису. Попробуйте еще раз чуть позже.',
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (!apiResponse.ok) {
      const errorText = await apiResponse.text();
      console.error('API error:', apiResponse.status, errorText);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `API вернул ошибку: ${apiResponse.status}` 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiData = await apiResponse.json();
    console.log('API response received:', apiData.success, 'was_modified:', apiData.was_modified);

    // Extract response data according to new API format
    let responseText = '';
    let textOutput: string | null = null;
    let plots: string[] = [];
    let code: string | null = null;
    let resultData: string | null = null;
    let modifiedCsv: string | null = null;
    let wasModified = false;

    if (apiData.success) {
      textOutput = apiData.text_output || null;
      resultData = typeof apiData.result_data === 'string' ? apiData.result_data : null;
      responseText = textOutput || 'Анализ выполнен успешно.';
      plots = apiData.plots || [];
      code = apiData.final_code || null;
      modifiedCsv = apiData.modified_csv || null;
      wasModified = apiData.was_modified || false;
    } else {
      responseText = apiData.error || 'Произошла ошибка при анализе';
    }

    return new Response(
      JSON.stringify({
        success: apiData.success,
        response: responseText,
        plots: plots,
        code: code,
        result_data: resultData,
        text_output: textOutput,
        modified_csv: modifiedCsv,
        was_modified: wasModified,
        original_filename: originalFilename,
        error: apiData.success ? null : apiData.error,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in chat-with-julius:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
