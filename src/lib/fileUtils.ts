/**
 * Convert base64 string to File object
 */
export function base64ToFile(base64: string, filename: string): File {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: 'text/csv;charset=utf-8;' });
  
  return new File([blob], filename, { type: 'text/csv' });
}

/**
 * Download CSV file from base64 string with proper encoding for Excel
 */
export function downloadFile(base64: string, filename: string): void {
  // Create download link using data URI with utf-8-sig charset for Excel compatibility
  const link = document.createElement('a');
  link.href = `data:text/csv;charset=utf-8-sig;base64,${base64}`;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Format file size to human readable format
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
