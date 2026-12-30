import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/features/seo/breadcrumbs';
import { cn } from '@/lib/cn';
import { sitePage } from './styles';

export function TextPage({
  path,
  title,
  lead,
  children,
}: {
  path: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <Breadcrumbs crumbs={[{ name: title, path }]} />
      <h1 className="mt-2 type-display">{title}</h1>
      <p className="mt-4 max-w-[55ch] type-title font-normal md:mt-6">{lead}</p>
      <div className="mt-8 divide-y divide-line border-t border-line md:mt-12">
        {children}
      </div>
    </main>
  );
}

export function TextSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="grid grid-cols-1 gap-3 py-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-12"
    >
      <h2 className="type-title">{title}</h2>
      <div className="flex max-w-[65ch] flex-col items-start gap-3">
        {children}
      </div>
    </section>
  );
}
