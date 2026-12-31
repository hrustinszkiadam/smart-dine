import dynamic from 'next/dynamic';

// The form brings Zod with it, which nobody needs before the last step
export const loadDetailsForm = () => import('./details-form');

export const DetailsForm = dynamic(
  async () => (await loadDetailsForm()).DetailsForm,
);
