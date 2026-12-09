import { type Msg, msg } from "@/lib/message";

/** An error after which the file is unfit for import. It carries a message key the client translates. */
export class XtbParseError extends Error {
  readonly msg: Msg;

  constructor(key: string, values?: Record<string, string | number>) {
    super(key);
    this.name = "XtbParseError";
    this.msg = msg(key, values);
  }
}
