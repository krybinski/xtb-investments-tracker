/** An error after which the file is unfit for import. The message is in Polish and goes to the user. */
export class XtbParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "XtbParseError";
  }
}
