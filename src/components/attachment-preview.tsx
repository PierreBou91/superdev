"use client";

import { Download, FileText } from "lucide-react";
import type { AttachmentRow } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { t } from "@/lib/i18n";

function AttachmentView({ a }: { a: AttachmentRow }) {
  const url = `/api/attachments/${a.id}`;
  const isImage = a.mimeType.startsWith("image/");
  const isPdf = a.mimeType === "application/pdf";

  return (
    <div className="rounded-lg border border-border bg-background/40 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{a.filename}</span>
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.common.download}
          nativeButton={false}
          render={<a href={url} download={a.filename} />}
        >
          <Download className="size-4" />
        </Button>
      </div>
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={a.filename}
          className="max-h-[60vh] w-full rounded-md object-contain"
        />
      ) : isPdf ? (
        <iframe
          src={url}
          title={a.filename}
          className="h-[60vh] w-full rounded-md border border-border"
        />
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-primary underline"
        >
          {t.transactions.openFile}
        </a>
      )}
    </div>
  );
}

export function AttachmentPreviewDialog({
  attachments,
  onOpenChange,
}: {
  attachments: AttachmentRow[] | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!attachments} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading">
            {t.transactions.attachments}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t.transactions.attachments}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[72vh] space-y-3 overflow-auto">
          {attachments?.map((a) => (
            <AttachmentView key={a.id} a={a} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
