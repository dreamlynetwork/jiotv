import { useEffect, useState } from "react";

const lightLogoCache = new Map<string, boolean>();

function detectLightLogo(src: string, onDone: (isLight: boolean) => void): () => void {
  if (lightLogoCache.has(src)) {
    onDone(lightLogoCache.get(src)!);
    return () => {};
  }
  let cancelled = false;
  const probe = new Image();
  probe.crossOrigin = "anonymous";
  probe.referrerPolicy = "no-referrer";
  probe.onload = () => {
    if (cancelled) return;
    try {
      const size = 32;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(probe, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);
      let transparent = 0;
      let visible = 0;
      let light = 0;
      const total = size * size;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 200) transparent++;
        if (a >= 32) {
          visible++;
          const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          if (lum >= 205) light++;
        }
      }
      const isLight = transparent >= total * 0.15 && visible > 0 && light / visible >= 0.65;
      lightLogoCache.set(src, isLight);
      onDone(isLight);
    } catch {
      lightLogoCache.set(src, false);
    }
  };
  probe.onerror = () => {
    if (!cancelled) lightLogoCache.set(src, false);
  };
  probe.src = src;
  return () => { cancelled = true; };
}

/**
 * Channel logo with a clean monogram fallback so missing or hotlink-blocked
 * images never leave a broken frame or blank gap.
 */
export function ChannelLogo({
  src,
  name,
  className = "h-12 w-20",
  surface = "card",
}: {
  src?: string;
  name: string;
  className?: string;
  surface?: "card" | "hud";
}) {
  const [failed, setFailed] = useState(false);
  const [isLight, setIsLight] = useState(() => (src ? Boolean(lightLogoCache.get(src)) : false));

  useEffect(() => {
    setFailed(false);
    setIsLight(src ? Boolean(lightLogoCache.get(src)) : false);
    if (!src || surface === "hud") return;
    return detectLightLogo(src, setIsLight);
  }, [src, surface]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "TV";

  const frameClass = surface === "hud" ? "channel-logo-frame-hud" : "channel-logo-frame";

  return (
    <div
      className={`${className} channel-logo ${frameClass} overflow-visible p-[2px] shrink-0 flex items-center justify-center select-none min-w-0 min-h-0`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`h-full w-full max-h-full max-w-full object-contain block${isLight ? " logo-light" : ""}`}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="h-full w-full flex items-center justify-center text-xs font-semibold tracking-tight">
          {initials}
        </span>
      )}
    </div>
  );
}

/**
 * Programme preview image (16:9) with an informative broadcast fallback card
 * displaying the channel logo and title if the guide lacks a show poster.
 */
export function ProgramPreview({
  poster,
  title,
  channelName,
  logoUrl,
  label,
  className = "w-full aspect-video",
  compact = false,
}: {
  poster?: string;
  title: string;
  channelName: string;
  logoUrl?: string;
  label?: string;
  className?: string;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [poster]);

  const hasImage = Boolean(poster) && !failed;

  return (
    <div
      className={`${className} relative rounded-lg overflow-hidden border border-border bg-surface-2 shrink-0`}
    >
      {hasImage ? (
        <>
          <img
            src={poster}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
          {label && (
            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-medium tracking-wide">
              {label}
            </span>
          )}
        </>
      ) : (
        <div
          className="h-full w-full flex flex-col justify-between p-2.5"
          style={{
            background:
              "linear-gradient(135deg, var(--surface-2) 0%, var(--surface) 60%, var(--accent-soft) 100%)",
          }}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <ChannelLogo
              src={logoUrl}
              name={channelName}
              className={compact ? "h-7 w-12" : "h-9 w-16"}
            />
            {label && (
              <span className="text-[10px] font-medium text-muted truncate">{label}</span>
            )}
          </div>
          <div className="min-w-0">
            <div className={`${compact ? "text-[11px]" : "text-xs"} font-medium text-fg line-clamp-2 leading-snug`}>
              {title}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
