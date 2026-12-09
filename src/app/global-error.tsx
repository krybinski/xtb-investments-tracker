"use client";

/** Ostatnia deska ratunku, gdy zawiedzie sam układ strony. Renderuje własny dokument, więc bez stylów aplikacji. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pl">
      <body
        style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1rem", textAlign: "center" }}
      >
        <h1>Coś poszło nie tak</h1>
        <p>Aplikacja napotkała nieoczekiwany błąd.</p>
        <button type="button" onClick={() => retry()}>
          Spróbuj ponownie
        </button>
      </body>
    </html>
  );
}
