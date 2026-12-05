import React, { useState } from 'react';
import { Image as ImageIcon, User } from 'lucide-react';

export function BrandLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" fill="#0F766E" />
      <path
        d="M11 29V11H19.5C23.1 11 25.5 13.1 25.5 16.4C25.5 18.8 24.1 20.6 21.8 21.3L26.5 29H22.2L18.1 21.8H14.6V29H11ZM14.6 18.7H19.1C20.9 18.7 21.9 17.8 21.9 16.4C21.9 15 20.9 14.1 19.1 14.1H14.6V18.7Z"
        fill="#FFFFFF"
      />
      <circle cx="30" cy="12" r="3" fill="#5EEAD4" />
    </svg>
  );
}

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  variant?: 'avatar' | 'media';
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  variant = 'media',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    if (variant === 'avatar') {
      const initials = (fallbackLabel || alt || 'U')
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');
      return (
        <div
          className={`flex items-center justify-center bg-teal-900/10 dark:bg-teal-400/15 text-teal-800 dark:text-teal-200 font-semibold select-none ${className}`}
          aria-label={alt}
        >
          {initials || <User className="w-4 h-4" />}
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 p-6 text-center ${className}`}
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 opacity-60" />
        <span className="text-xs font-medium max-w-xs truncate">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
