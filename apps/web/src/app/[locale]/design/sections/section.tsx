import { useId, type ReactNode } from 'react';

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section
      aria-labelledby={id}
      className="space-y-6 border-t border-line pt-6"
    >
      <h2 id={id} className="type-heading">
        {title}
      </h2>
      {/* Kitchen controls are only readable on a surface */}
      <div
        data-surface
        className="space-y-6 in-data-[theme=kitchen]:rounded-lg in-data-[theme=kitchen]:bg-surface in-data-[theme=kitchen]:p-4 in-data-[theme=kitchen]:text-ink"
      >
        {children}
      </div>
    </section>
  );
}

export function Example({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-3">
      <h3 className="type-title">{title}</h3>
      {children}
    </div>
  );
}
