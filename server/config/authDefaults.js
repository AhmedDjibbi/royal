// Fallback auth/admin configuration for deployments without environment
// variables. WARNING: anyone with access to this repository can read these
// values. Override them with JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, and
// ADMIN_NAME environment variables for real production deployments.

export const DEFAULT_JWT_SECRET = 'ZKyt9-q1_UIrsmKWHlHF5KetxW6ilVCiSedcWEHE1cDMFwGprinnwKFQPEmCfpJf';
export const DEFAULT_ADMIN_EMAIL = 'admin@royalthalassa.local';
export const DEFAULT_ADMIN_PASSWORD = '1nqTyFSoULtX9OhOjXHt47Jk';
export const DEFAULT_ADMIN_NAME = 'Hotel Administrator';

export const resolveJwtSecret = () => {
  const configured = (process.env.JWT_SECRET || '').trim();
  if (configured && configured.length >= 32 && !configured.startsWith('replace-')) {
    return configured;
  }
  return DEFAULT_JWT_SECRET;
};

export const resolveAdminCredentials = () => {
  const configuredEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const configuredPassword = process.env.ADMIN_PASSWORD || '';
  const configuredName = (process.env.ADMIN_NAME || '').trim();

  return {
    email: configuredEmail && !configuredEmail.startsWith('replace-')
      ? configuredEmail
      : DEFAULT_ADMIN_EMAIL,
    password: configuredPassword && !configuredPassword.startsWith('replace-')
      ? configuredPassword
      : DEFAULT_ADMIN_PASSWORD,
    name: configuredName && !configuredName.startsWith('replace-')
      ? configuredName
      : DEFAULT_ADMIN_NAME
  };
};
