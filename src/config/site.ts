import { env } from "@/config/env";

export type NavItem = {
  label: string;
  href: string;
};

const nav: NavItem[] = [{ label: "Ana Sayfa", href: "/" }];

export const siteConfig = {
  name: "Gelir Panosu",
  description:
    "Mobil oyunlarınızın gelir, indirme ve oynanış verisi tek ekranda",
  lang: "tr",
  url: env.NEXT_PUBLIC_SITE_URL,
  nav,
};
