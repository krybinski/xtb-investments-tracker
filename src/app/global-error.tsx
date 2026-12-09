"use client";

/** Last resort when the root layout itself fails. Renders its own document, so without the app's styles. */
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
