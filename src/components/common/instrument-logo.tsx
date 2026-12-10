"use client";

import { useCallback, useState } from "react";

/** A remote logo that gives way to `fallback` when it fails to load. Give it a `key` of `src`. */
export function InstrumentLogo({ src, fallback }: { src: string; fallback: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  // The image is in the server's HTML, so it may have failed before React could attach `onError`.
  const checkLoaded = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return fallback;
  return (
    // oxlint-disable-next-line nextjs/no-img-element -- hotlink to the Brandfetch CDN, next/image is forbidden by its terms
    <img
      ref={checkLoaded}
      src={src}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="size-full rounded-full bg-white object-contain p-0.5 ring-1 ring-border"
    />
  );
}
