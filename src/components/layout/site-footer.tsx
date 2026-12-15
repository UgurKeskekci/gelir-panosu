import { Container } from "@/components/layout/container";
import { siteConfig } from "@/config/site";
import { CurrentYear } from "@/components/ui/current-year";

export function SiteFooter() {
  return (
    <footer className="border-t border-current/10">
      <Container className="flex h-16 items-center text-sm opacity-70">
        © <CurrentYear /> {siteConfig.name}
      </Container>
    </footer>
  );
}
