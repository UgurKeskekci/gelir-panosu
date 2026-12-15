import { api } from "@/lib/api/client";

// Browser side: asks the server to run the collector again.
export function yenileIstegi() {
  return api.post<{ tamam: boolean; cikti: string }>("/yenile");
}
