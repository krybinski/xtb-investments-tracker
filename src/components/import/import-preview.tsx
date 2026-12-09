import {
  CircleCheckIcon,
  CircleMinusIcon,
  CircleXIcon,
  InfoIcon,
  TriangleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Money } from "@/components/common/money";
import { ImportActions } from "@/components/import/import-actions";
import {
  CashOperationsTable,
  ClosedPositionsTable,
  OpenPositionsTable,
} from "@/components/import/preview-tables";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatDateTime, formatInteger, formatPln, pluralPl } from "@/lib/format";
import { parseStaged, type StagedImport } from "@/lib/import/staged";
import { getImportWithAccount, getLatestConfirmedExportedAt } from "@/lib/import/service";

const idSchema = z.uuid();

const STATUS_LABEL = {
  pending: "Do zatwierdzenia",
  confirmed: "Zatwierdzony",
  rejected: "Odrzucony",
} as const;

function StatCard({
  title,
  value,
  children,
}: {
  title: string;
  value: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{children}</CardContent>
    </Card>
  );
}

export async function ImportPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const data = await getImportWithAccount(id);
  if (!data) notFound();
  const { import: imp, account } = data;
  const { summary } = imp;
  const { counts } = summary;
  const pending = imp.status === "pending";

  let staged: StagedImport | null = null;
  let stagedBroken = false;
  if (pending) {
    try {
      staged = parseStaged(imp.staged);
    } catch {
      stagedBroken = true;
    }
  }

  const latestExportedAt = pending ? await getLatestConfirmedExportedAt(account.id) : null;
  const olderThanLatest = latestExportedAt !== null && imp.exportedAt < latestExportedAt;
  const newRecords = counts.cashNew + counts.closedNew;
  const nothingNew = newRecords === 0;
  const failedChecks = summary.checks.filter((c) => !c.ok);

  const confirmLabel = nothingNew
    ? olderThanLatest
      ? "Brak zmian do zatwierdzenia"
      : "Zaktualizuj tylko wycenę"
    : `Zatwierdź import (${formatInteger(newRecords)})`;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Podgląd importu</h1>
          <Badge variant={pending ? "default" : "secondary"}>{STATUS_LABEL[imp.status]}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Konto <span className="font-medium text-foreground">{account.product}</span> (
          {account.xtbAccountNo}) · plik {imp.fileName} · wycena z {formatDateTime(imp.exportedAt)}{" "}
          · zakres {formatDate(imp.dateFrom)} – {formatDate(imp.dateTo)}
        </p>
      </div>

      {!pending ? (
        <Alert>
          <InfoIcon aria-hidden />
          <AlertTitle>
            {imp.status === "confirmed" ? "Import został zatwierdzony" : "Import został odrzucony"}
            {imp.decidedAt ? ` (${formatDateTime(imp.decidedAt)})` : ""}
          </AlertTitle>
          <AlertDescription>
            {imp.status === "confirmed" && summary.inserted
              ? `Dodano ${formatInteger(summary.inserted.cash)} operacji gotówkowych i ${formatInteger(summary.inserted.closed)} pozycji zamkniętych, zapisano zrzut ${formatInteger(summary.inserted.open)} pozycji otwartych.`
              : "Żadne dane z tego pliku nie zostały dodane do bazy."}{" "}
            <Link
              href={imp.status === "confirmed" ? "/" : "/import"}
              className="font-medium underline underline-offset-4"
            >
              {imp.status === "confirmed" ? "Przejdź do pulpitu" : "Wgraj plik ponownie"}
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      {pending ? (
        <div className="space-y-3">
          {summary.gap ? (
            <Alert variant="destructive">
              <TriangleAlertIcon aria-hidden />
              <AlertTitle>Możliwa luka w danych</AlertTitle>
              <AlertDescription>
                Poprzedni zatwierdzony import tego konta sięga do{" "}
                {formatDateTime(new Date(summary.gap.previousDateTo))}, a ten plik zaczyna się od{" "}
                {formatDateTime(imp.dateFrom)}. Operacje z przedziału pomiędzy nie zostały
                zaimportowane, więc saldo gotówki i wartość portfela mogą być błędne. Wyeksportuj
                plik od {formatDate(new Date(summary.gap.previousDateTo))} lub wcześniej.
              </AlertDescription>
            </Alert>
          ) : null}
          {failedChecks.length > 0 ? (
            <Alert variant="destructive">
              <CircleXIcon aria-hidden />
              <AlertTitle>Kontrole poprawności nie przeszły</AlertTitle>
              <AlertDescription>
                Sumy policzone z wierszy różnią się od sum podanych w pliku. Któryś wiersz mógł
                zostać pominięty lub źle odczytany. Szczegóły są poniżej.
              </AlertDescription>
            </Alert>
          ) : null}
          {summary.productMismatch ? (
            <Alert variant="destructive">
              <TriangleAlertIcon aria-hidden />
              <AlertTitle>Inny rodzaj konta niż dotychczas</AlertTitle>
              <AlertDescription>
                Numer konta {account.xtbAccountNo} był dotąd zapisany jako „
                {summary.productMismatch.stored}”, a plik wskazuje „{summary.productMismatch.file}”.
                Sprawdź, czy to na pewno plik tego konta.
              </AlertDescription>
            </Alert>
          ) : null}
          {summary.duplicateOf ? (
            <Alert>
              <InfoIcon aria-hidden />
              <AlertTitle>Ten plik był już zatwierdzony</AlertTitle>
              <AlertDescription>
                Identyczny plik został zaimportowany
                {summary.duplicateOf.decidedAt
                  ? ` ${formatDateTime(new Date(summary.duplicateOf.decidedAt))}`
                  : ""}
                . Operacje z niego są już w bazie.
              </AlertDescription>
            </Alert>
          ) : null}
          {olderThanLatest ? (
            <Alert>
              <InfoIcon aria-hidden />
              <AlertTitle>Plik starszy niż ostatni import tego konta</AlertTitle>
              <AlertDescription>
                Wycena pozycji otwartych nie zostanie zmieniona, bo obowiązuje nowsza z{" "}
                {formatDateTime(latestExportedAt)}. Nowe operacje z tego pliku zostaną dodane.
              </AlertDescription>
            </Alert>
          ) : null}
          {nothingNew && !summary.duplicateOf ? (
            <Alert>
              <InfoIcon aria-hidden />
              <AlertTitle>Brak nowych operacji</AlertTitle>
              <AlertDescription>
                Wszystkie operacje z tego pliku są już w bazie.
                {olderThanLatest ? "" : " Zatwierdzenie odświeży tylko wycenę pozycji otwartych."}
              </AlertDescription>
            </Alert>
          ) : null}
          {stagedBroken ? (
            <Alert variant="destructive">
              <TriangleAlertIcon aria-hidden />
              <AlertTitle>Dane importu są uszkodzone</AlertTitle>
              <AlertDescription>Odrzuć ten import i wgraj plik ponownie.</AlertDescription>
            </Alert>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard title="Nowe operacje gotówkowe" value={formatInteger(counts.cashNew)}>
          {formatInteger(counts.cashNew + counts.cashKnown)} w pliku, z czego{" "}
          {formatInteger(counts.cashKnown)} {pluralPl(counts.cashKnown, "jest", "są", "jest")} już w
          bazie
        </StatCard>
        <StatCard title="Nowe pozycje zamknięte" value={formatInteger(counts.closedNew)}>
          {formatInteger(counts.closedNew + counts.closedKnown)} w pliku, z czego{" "}
          {formatInteger(counts.closedKnown)} {pluralPl(counts.closedKnown, "jest", "są", "jest")}{" "}
          już w bazie
        </StatCard>
        <StatCard title="Pozycje otwarte (wycena)" value={formatInteger(counts.openPositions)}>
          Wartość {formatPln(imp.openValue)}, wynik <Money value={imp.openProfit} signed />
        </StatCard>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Kontrole poprawności</CardTitle>
          <CardDescription>
            Sumy policzone z wierszy porównane z sumami, które XTB podaje w pliku.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {summary.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-2">
                {check.expected === null ? (
                  <CircleMinusIcon
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                ) : check.ok ? (
                  <CircleCheckIcon
                    className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden
                  />
                ) : (
                  <CircleXIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                )}
                <span>
                  {check.label}
                  <span className="block text-muted-foreground">
                    {check.expected === null
                      ? "Pominięto: brak wartości w pliku."
                      : check.ok
                        ? `Zgodne (${formatPln(check.actual)}).`
                        : `Niezgodne: policzono ${formatPln(check.actual)}, w pliku ${formatPln(check.expected)}.`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {summary.warnings.length > 0 ? (
        <details className="rounded-lg border p-4 text-sm">
          <summary className="cursor-pointer font-medium">
            Ostrzeżenia ({formatInteger(summary.warnings.length)})
          </summary>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
            {summary.warnings.map((w, i) => (
              <li key={i}>
                {w.sheet}
                {w.row ? `, wiersz ${w.row}` : ""}: {w.message}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {staged ? (
        <Tabs defaultValue="cash">
          <TabsList className="h-auto w-full flex-col sm:w-fit sm:flex-row">
            <TabsTrigger value="cash">
              Operacje gotówkowe ({formatInteger(staged.cashOperations.length)})
            </TabsTrigger>
            <TabsTrigger value="closed">
              Pozycje zamknięte ({formatInteger(staged.closedPositions.length)})
            </TabsTrigger>
            <TabsTrigger value="open">
              Pozycje otwarte ({formatInteger(staged.openPositions.length)})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="cash">
            <CashOperationsTable rows={staged.cashOperations} />
          </TabsContent>
          <TabsContent value="closed">
            <ClosedPositionsTable rows={staged.closedPositions} />
          </TabsContent>
          <TabsContent value="open" className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {olderThanLatest
                ? "To zrzut stanu z chwili eksportu. Nie zmieni wyceny, bo obowiązuje nowszy import."
                : "To zrzut stanu z chwili eksportu. Zastąpi aktualny stan otwartych pozycji (wycena na dzień eksportu)."}
            </p>
            <OpenPositionsTable rows={staged.openPositions} />
          </TabsContent>
        </Tabs>
      ) : null}

      {pending && !stagedBroken ? (
        <ImportActions
          importId={imp.id}
          confirmLabel={confirmLabel}
          confirmDisabled={nothingNew && olderThanLatest}
        />
      ) : null}
      {pending && stagedBroken ? (
        <div className="flex justify-end">
          <Link href="/import" className={buttonVariants({ variant: "outline" })}>
            Wróć do importu
          </Link>
        </div>
      ) : null}
    </div>
  );
}
