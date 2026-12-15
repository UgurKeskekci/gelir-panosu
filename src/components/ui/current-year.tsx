// Next.js 16 (cacheComponents) rejects a bare `new Date()` during prerender,
// in server and client components alike. "use cache" bakes the year into the
// static page; it refreshes on the next build.
async function getYear() {
  "use cache";
  return new Date().getFullYear();
}

export async function CurrentYear() {
  return <>{await getYear()}</>;
}
