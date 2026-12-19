import { useState } from 'react';

interface AvatarProps {
  src?: string | null;
  name: string;
  sizeClass?: string;
  ringClass?: string;
}

export function Avatar({
  src,
  name,
  sizeClass = 'w-10 h-10 text-sm',
  ringClass = 'ring-1 ring-slate-200',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} ${ringClass} rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white font-display font-semibold flex items-center justify-center shrink-0 select-none`}
        aria-label={name}
      >
        {initials || 'AM'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${ringClass} rounded-full object-cover object-top bg-slate-100 shrink-0`}
    />
  );
}
