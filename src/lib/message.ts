// Server-side code never produces user-facing text. It returns a message key plus values, and the client
// translates it (the language is chosen in the browser). Keys live under `serverMessages` in `src/i18n/messages`.

export type MessageValues = Record<string, string | number>;

export type Msg = { key: string; values?: MessageValues };

export const msg = (key: string, values?: MessageValues): Msg => ({ key, values });
