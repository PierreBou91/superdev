"use client";

import { Download, FileSpreadsheet, FileArchive, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t } from "@/lib/i18n";

export function ExportMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm">
            <Download className="size-4" />
            {t.common.export}
            <ChevronDown className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          render={<a href="/api/export/transactions.csv" download />}
        >
          <FileSpreadsheet className="size-4" />
          Dépenses & revenus (CSV)
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<a href="/api/export/settlements.csv" download />}
        >
          <FileSpreadsheet className="size-4" />
          Remboursements (CSV)
        </DropdownMenuItem>
        <DropdownMenuItem render={<a href="/api/export/archive.zip" download />}>
          <FileArchive className="size-4" />
          Archive complète (ZIP + justificatifs)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
