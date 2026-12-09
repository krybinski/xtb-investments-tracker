"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Granica błędów dla wszystkich stron (np. gdy baza danych nie odpowiada). */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center"
    >
      <TriangleAlertIcon className="size-8 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-semibold">Coś poszło nie tak</h1>
      <p className="text-sm text-muted-foreground">
        Nie udało się wczytać strony. Sprawdź, czy baza danych działa (<code>pnpm db:up</code>), i
        spróbuj ponownie.
      </p>
      <Button onClick={() => retry()}>Spróbuj ponownie</Button>
    </div>
  );
}
