import { useState } from 'react';

// Scene art with a graceful fallback when the picture is missing or fails to load.
export default function Art({ src, className = '', loading, fallbackClass = 'bg-linear-to-br from-gulabi-deep/50 via-dusk to-ink' }) {
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return <div className={`${className} ${fallbackClass}`} aria-hidden="true" />;
  return <img src={src} alt="" loading={loading} onError={() => setFailed(src)} className={className} />;
}
