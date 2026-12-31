'use client';

import { type ComponentProps, useEffect, useState } from 'react';
import type { DetailsForm as Form } from './details-form';

let loaded: typeof Form | undefined;

/** The form brings Zod with it, which nobody needs before the last step. */
export async function loadDetailsForm() {
  ({ DetailsForm: loaded } = await import('./details-form'));
}

/** Not `lazy`, which hides the page for a moment even when the form is here already. */
export function DetailsForm(props: ComponentProps<typeof Form>) {
  const [LoadedForm, setLoadedForm] = useState(() => loaded);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    if (LoadedForm) return;
    loadDetailsForm().then(() => setLoadedForm(() => loaded), setError);
  }, [LoadedForm]);

  if (error) throw error;
  return LoadedForm ? (
    <LoadedForm {...props} />
  ) : (
    <div aria-busy className="min-h-96" />
  );
}
