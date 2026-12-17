import type { ReactNode } from "react";
import { TributoAuthGuardian } from "@/components/tributo-auth-guardian";

/**
 * App-wide client provider mounted once near the root (in `src/routes/__root.tsx`):
 * Protege el acceso en producción mediante SSO oficial de TributoApp S.A.S.
 * manteniendo intacto el flujo en desarrollo local (localhost).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return <TributoAuthGuardian>{children}</TributoAuthGuardian>;
}
