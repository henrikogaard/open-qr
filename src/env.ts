// Consumed by SvelteKit 3 compiler to generate $app/env/private
import { defineEnvVars } from '@sveltejs/kit/env';

const optionalString = (value: string | undefined) => value;

export const variables = defineEnvVars({
  DATABASE_URL: { schema: optionalString },
  RESEND_API_KEY: { schema: optionalString },
  SMTP_HOST: { schema: optionalString },
  SMTP_PORT: { schema: optionalString },
  SMTP_USER: { schema: optionalString },
  SMTP_PASS: { schema: optionalString },
  SMTP_FROM: { schema: optionalString },
  MAIL_FROM: { schema: optionalString },
  OPENQR_AUTO_PROMOTE_FIRST_USER: { schema: optionalString }
});
