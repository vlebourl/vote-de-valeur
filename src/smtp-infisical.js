import { readFile } from 'node:fs/promises';

const infisical = 'https://infisical.tiarkaerell.com';
const smtpHost = 'email-smtp.eu-west-3.amazonaws.com';
const fields = ['SMTP_USER', 'SMTP_PASSWORD'];

export async function loadSmtpCredentials(env = process.env, read = readFile, request = fetch) {
  const file = env.SMTP_INFISICAL_FILE;
  if (!file) return;
  if (env.SMTP_HOST !== smtpHost || env.SMTP_PORT !== '587') {
    throw new Error('SMTP Infisical exige le serveur Amazon SES Paris sur le port 587.');
  }

  try {
    const { clientId, clientSecret, projectId } = JSON.parse(await read(file, 'utf8'));
    const headers = { 'User-Agent': 'Cockpit/1.0' };
    const options = { redirect: 'error', signal: AbortSignal.timeout(15_000) };
    const login = await request(infisical + '/api/v1/auth/universal-auth/login', {
      ...options,
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, clientSecret }),
    });
    if (!login.ok) throw new Error();
    const { accessToken } = await login.json();
    if (!accessToken) throw new Error();
    const params = new URLSearchParams({ projectId, environment: 'prod', secretPath: '/', type: 'shared' });
    const values = await Promise.all(fields.map(async (name) => {
      const result = await request(`${infisical}/api/v4/secrets/${name}?${params}`, {
        ...options, headers: { ...headers, Authorization: `Bearer ${accessToken}` },
      });
      if (!result.ok) throw new Error();
      return (await result.json()).secret.secretValue;
    }));
    const [user, password] = values;
    if (!/^AKIA[A-Z0-9]{16}$/.test(user) || !/^B[A-Za-z0-9+/]{43}$/.test(password)) throw new Error();
    env.SMTP_USER = user;
    env.SMTP_PASSWORD = password;
  } catch {
    throw new Error('Impossible de charger la paire SMTP SES depuis Infisical.');
  }
}

await loadSmtpCredentials();
