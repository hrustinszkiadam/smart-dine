/**
 * The API is offline during the build, so no real address is known then. Next.js still wants one
 * to check the page with. It is an ordinary 404, and real pages are created on their first visit.
 */
export const unknownParam = '-';
