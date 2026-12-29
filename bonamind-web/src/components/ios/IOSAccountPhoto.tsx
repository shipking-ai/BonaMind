import React, { useState } from "react";

/** The account's picture filling a round slot, or `children` (the initials) without one. */
export default function IOSAccountPhoto({ src, children }: { src?: string | null; children: React.ReactNode }) {
  // Remembers which picture failed, so a new one gets its own try.
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return <>{children}</>;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      onError={() => setFailed(src)}
      style={{ width: "100%", height: "100%", borderRadius: 999, objectFit: "cover", display: "block" }}
    />
  );
}
