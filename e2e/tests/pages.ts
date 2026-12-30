export const publicPages = [
  '/',
  '/restaurants',
  '/restaurants/in/budapest',
  '/restaurants/cuisine/italian',
  '/r/fustos-kanal',
  '/demo',
  '/about',
  '/privacy',
];

export const inHungarian = (path: string) =>
  path === '/' ? '/hu' : `/hu${path}`;

export const inBothLanguages = publicPages.flatMap((path) => [
  path,
  inHungarian(path),
]);
