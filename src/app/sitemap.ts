import type { MetadataRoute } from "next";

import { siteConfig } from "@/config/site";

// Add an entry for every new public page.
const routes = [""];

// Static by default. cacheComponents (on in Next 16 scaffolds) forbids the
// old `dynamic = "force-static"` segment config and a bare `new Date()`;
// "use cache" bakes the date in at build time.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  return routes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified: new Date(),
  }));
}
