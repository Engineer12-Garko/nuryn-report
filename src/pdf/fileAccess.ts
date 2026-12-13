export interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: Array<{ description?: string; accept: Record<string, string[]> }>;
}

export interface WritableStreamLike {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}

export interface FileHandleLike {
  createWritable(): Promise<WritableStreamLike>;
}

export interface DirectoryHandleLike {
  getFileHandle(name: string, options: { create: boolean }): Promise<FileHandleLike>;
}

declare global {
  interface Window {
    showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<FileHandleLike>;
    showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<DirectoryHandleLike>;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

const PDF_TYPE = [{ description: "PDF document", accept: { "application/pdf": [".pdf"] } }];

/** Native save dialog when the browser offers one. Cancel returns "cancelled" and writes nothing. */
export async function savePdfBlob(blob: Blob, filename: string): Promise<"saved" | "downloaded" | "cancelled"> {
  if (typeof window.showSaveFilePicker === "function") {
    try {
      const handle = await window.showSaveFilePicker({ suggestedName: filename, types: PDF_TYPE });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return "saved";
    } catch (error) {
      if (isAbortError(error)) return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return "downloaded";
}

export async function pickExportDirectory(): Promise<DirectoryHandleLike | "cancelled" | "unsupported"> {
  if (typeof window.showDirectoryPicker !== "function") return "unsupported";
  try {
    return await window.showDirectoryPicker({ mode: "readwrite" });
  } catch (error) {
    if (isAbortError(error)) return "cancelled";
    throw error;
  }
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
