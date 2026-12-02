export type StoryMediaKind = "IMAGE" | "VIDEO" | "AUDIO";

export type MediaReferenceInput = {
  kind: StoryMediaKind;
  reference: string;
  width?: number | null;
  height?: number | null;
  durationMs?: number | null;
};

export type SafeMediaReference = {
  kind: StoryMediaKind;
  reference: string;
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

export interface MediaReferenceProvider {
  readonly name: string;
  normalize(input: MediaReferenceInput): SafeMediaReference | null;
}

const LOCAL_REFERENCE = /^\/media\/(?!.*(?:\.\.|%2e|%2f|%5c|\\))[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp|gif|avif|mp4|webm|mp3|m4a|wav|ogg)$/i;
const EXTENSIONS: Record<StoryMediaKind, RegExp> = {
  IMAGE: /\.(?:png|jpe?g|webp|gif|avif)$/i,
  VIDEO: /\.(?:mp4|webm)$/i,
  AUDIO: /\.(?:mp3|m4a|wav|ogg)$/i,
};

function validDimension(value: number | null | undefined) {
  return value === undefined || value === null || (Number.isInteger(value) && value > 0 && value <= 10_000);
}

function validDuration(kind: StoryMediaKind, value: number | null | undefined) {
  if (value === undefined || value === null) return true;
  return kind !== "IMAGE" && Number.isInteger(value) && value > 0 && value <= 60 * 60 * 1000;
}

export const referenceMediaProvider: MediaReferenceProvider = {
  name: "reference",
  normalize(input) {
    if (!Object.hasOwn(EXTENSIONS, input.kind) || typeof input.reference !== "string") return null;
    const reference = input.reference.trim();
    if (!reference || reference.length > 2048 || !validDimension(input.width) || !validDimension(input.height) || !validDuration(input.kind, input.durationMs)) return null;

    let canonical: string;
    if (reference.startsWith("/")) {
      if (!LOCAL_REFERENCE.test(reference) || !EXTENSIONS[input.kind].test(reference)) return null;
      canonical = reference;
    } else {
      let url: URL;
      try { url = new URL(reference); } catch { return null; }
      if (url.protocol !== "https:" || url.username || url.password || !url.hostname || !EXTENSIONS[input.kind].test(url.pathname)) return null;
      canonical = url.toString();
    }

    return {
      kind: input.kind,
      reference: canonical,
      width: input.width ?? null,
      height: input.height ?? null,
      durationMs: input.durationMs ?? null,
    };
  },
};
