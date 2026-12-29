import { cn } from '@/lib/cn';

export function Logo({
  withWordmark = false,
  className,
}: {
  withWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg
        viewBox="0 0 32 32"
        className="size-8 shrink-0"
        {...(withWordmark
          ? { 'aria-hidden': true }
          : { role: 'img', 'aria-label': 'SmartDine' })}
      >
        <circle cx="16" cy="16" r="7.8" fill="currentColor" />
        {[45, 135, 225, 315].map((angle) => (
          <path
            key={angle}
            d="M11.2 7.69V4a3.2 3.2 0 0 1 3.2-3.2h3.2A3.2 3.2 0 0 1 20.8 4v3.69a9.6 9.6 0 0 0-9.6 0Z"
            transform={`rotate(${angle} 16 16)`}
            fill="currentColor"
          />
        ))}
      </svg>
      {withWordmark && (
        <span className="text-xl font-[650] font-stretch-[112%]">
          SmartDine
        </span>
      )}
    </span>
  );
}
