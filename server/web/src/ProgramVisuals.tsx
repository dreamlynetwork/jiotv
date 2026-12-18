import { useEffect, useState } from "react";

/**
 * Channel logo with a clean monogram fallback so missing or hotlink-blocked
 * images never leave a broken frame or blank gap.
 */
export function ChannelLogo({
  src,
  name,
  className = "h-12 w-12",
}: {
  src?: string;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "TV";

  return (
    <div
      className={`${className} rounded-full bg-surface-2 border border-border overflow-hidden shrink-0 grid place-items-center select-none`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-xs font-semibold text-muted tracking-tight">{initials}</span>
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
              className={compact ? "h-6 w-6" : "h-8 w-8"}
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
