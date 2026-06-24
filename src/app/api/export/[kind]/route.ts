import { NextRequest, NextResponse } from "next/server";
import { zipSync, strToU8 } from "fflate";
import { getSession } from "@/lib/session";
import {
  getTransactions,
  getSettlements,
  getAttachmentsWithKeys,
  type TransactionRow,
  type SettlementRow,
} from "@/lib/queries";
import { storage } from "@/lib/storage";
import { toCsv, centsToCsvAmount, isoToFrDate } from "@/lib/csv";

function transactionsCsv(txns: TransactionRow[]): string {
  const header = [
    "Date",
    "Type",
    "Montant (€)",
    "Catégorie",
    "Membre",
    "Description",
    "ID",
    "Dossier justificatifs",
  ];
  const rows = txns.map((tx) => [
    isoToFrDate(tx.occurredAt),
    tx.kind === "income" ? "Revenu" : "Dépense",
    centsToCsvAmount(tx.amountCents),
    tx.categoryLabel ?? tx.categoryId,
    tx.memberName ?? "",
    tx.description,
    tx.id,
    `justificatifs/${tx.id}`,
  ]);
  return toCsv([header, ...rows]);
}

function settlementsCsv(setts: SettlementRow[]): string {
  const header = ["Date", "De", "À", "Montant (€)", "Note", "ID"];
  const rows = setts.map((s) => [
    isoToFrDate(s.settledAt),
    s.fromName ?? "",
    s.toName ?? "",
    centsToCsvAmount(s.amountCents),
    s.note,
    s.id,
  ]);
  return toCsv([header, ...rows]);
}

function csvResponse(body: string, filename: string): NextResponse {
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

const ZIP_README = `Le Chalet — export

- depenses-revenus.csv : toutes les dépenses et revenus.
- remboursements.csv : tous les remboursements entre membres.
- justificatifs/<ID opération>/ : les fichiers joints à chaque opération.

La colonne « Dossier justificatifs » du CSV indique le dossier correspondant.
`;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ kind: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { kind } = await params;

  if (kind === "transactions.csv") {
    return csvResponse(
      transactionsCsv(await getTransactions()),
      "depenses-revenus.csv",
    );
  }

  if (kind === "settlements.csv") {
    return csvResponse(
      settlementsCsv(await getSettlements()),
      "remboursements.csv",
    );
  }

  if (kind === "archive.zip") {
    const [txns, setts, atts] = await Promise.all([
      getTransactions(),
      getSettlements(),
      getAttachmentsWithKeys(),
    ]);

    const files: Record<string, Uint8Array> = {
      "depenses-revenus.csv": strToU8(transactionsCsv(txns)),
      "remboursements.csv": strToU8(settlementsCsv(setts)),
      "LISEZMOI.txt": strToU8(ZIP_README),
    };

    for (const a of atts) {
      try {
        const buf = await storage.get(a.storageKey);
        files[`justificatifs/${a.transactionId}/${a.id}-${a.filename}`] =
          new Uint8Array(buf);
      } catch {
        // Skip a missing file rather than failing the whole export.
      }
    }

    const zipped = zipSync(files, { level: 6 });
    return new NextResponse(zipped as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="chalet-export.zip"`,
      },
    });
  }

  return NextResponse.json({ error: "Type d’export inconnu" }, { status: 404 });
}
