import { serializeData } from './structured-data';

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeData(data) }}
    />
  );
}
