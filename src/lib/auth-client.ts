"use client";

import { createAuthClient } from "better-auth/react";
import { organizationClient, twoFactorClient } from "better-auth/client/plugins";
import { passkeyClient } from "@better-auth/passkey/client";
import { ac, roles } from "@/server/auth/permissions";

export const authClient = createAuthClient({
  plugins: [
    organizationClient({ ac, roles }),
    twoFactorClient({
      onTwoFactorRedirect() {
        window.location.href = "/connexion/2fa";
      },
    }),
    passkeyClient(),
  ],
});

export { authErrorMessage } from "./auth-errors";
