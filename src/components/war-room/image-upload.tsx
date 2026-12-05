import { ImageUp, RefreshCw, Trash2 } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { validateImageFile } from "@/lib/validation";
import { cn } from "@/lib/utils";

export interface UploadedImage {
  file: File;
  url: string;
  width: number;
  height: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImageUpload({
  image,
  onChange,
}: {
  image: UploadedImage | null;
  onChange: (image: UploadedImage | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reject = (message: string) => {
    setError(message);
    toast.error(message);
  };

  const accept = (file: File) => {
    const problem = validateImageFile(file);
    if (problem) {
      reject(problem);
      return;
    }
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      setError(null);
      onChange({ file, url, width: probe.naturalWidth, height: probe.naturalHeight });
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      reject("This file could not be read as an image.");
    };
    probe.src = url;
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) accept(file);
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="sr-only"
        aria-label="Screenshot file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) accept(file);
          event.target.value = "";
        }}
      />
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-8 text-center transition-colors",
          dragging ? "border-primary bg-primary/10" : "border-border",
        )}
      >
        <ImageUp className="size-8 text-muted-foreground" />
        <p className="mt-3 text-sm font-medium">Drag and drop a base screenshot</p>
        <p className="mt-1 text-xs text-muted-foreground">JPG, JPEG or PNG, up to 10 MB</p>
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => inputRef.current?.click()}>
          {image ? <RefreshCw /> : <ImageUp />}
          {image ? "Replace image" : "Choose file"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {image ? (
        <div className="rounded-md border bg-background/40 p-3 text-sm" data-testid="file-info">
          <p className="truncate font-medium" title={image.file.name}>
            {image.file.name}
          </p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {image.width} × {image.height} px · {formatBytes(image.file.size)}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 -ml-2 text-destructive hover:text-destructive"
            onClick={() => {
              setError(null);
              onChange(null);
            }}
          >
            <Trash2 />
            Remove image
          </Button>
        </div>
      ) : null}
    </div>
  );
}
