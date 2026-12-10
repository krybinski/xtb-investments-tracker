/** Files in one upload: a few accounts, so this only guards against picking a whole folder. */
export const MAX_IMPORT_FILES = 10;

/** All files of one upload together; matches `serverActions.bodySizeLimit` in next.config.ts. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
