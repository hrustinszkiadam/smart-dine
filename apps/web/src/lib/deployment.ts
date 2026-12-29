/** Previews and local builds must stay out of search results. */
export const isProduction = () => process.env.VERCEL_ENV === 'production';
