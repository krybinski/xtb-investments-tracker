/** Błąd, po którym plik nie nadaje się do importu. Komunikat jest po polsku i trafia do użytkownika. */
export class XtbParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "XtbParseError";
  }
}
