import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSmtpCredentials } from '../src/smtp-infisical.js';

const env = () => ({
  SMTP_INFISICAL_FILE: '/var/lib/vdv-smtp/consumer.json',
  SMTP_HOST: 'email-smtp.eu-west-3.amazonaws.com',
  SMTP_PORT: '587',
  SMTP_USER: 'proton',
  SMTP_PASSWORD: 'proton',
});
const user = 'AKIA' + 'X'.repeat(16);
const password = 'B'.repeat(44);
const read = async () => '{"projectId":"exemple","clientId":"exemple","clientSecret":"factice"}';
const request = async (url, options) => {
  assert.equal(options.redirect, 'error');
  if (url.endsWith('/login')) return Response.json({ accessToken: 'factice' });
  assert.equal(options.headers.Authorization, 'Bearer factice');
  return Response.json({ secret: { secretValue: url.includes('/SMTP_USER?') ? user : password } });
};

test('SMTP sans option conserve les variables existantes', async () => {
  const vars = { SMTP_USER: 'proton' };
  await loadSmtpCredentials(vars, () => assert.fail('lecture inattendue'));
  assert.deepEqual(vars, { SMTP_USER: 'proton' });
});

test('SMTP SES charge les deux valeurs avant le démarrage', async () => {
  const vars = env();
  await loadSmtpCredentials(vars, read, request);
  assert.equal(vars.SMTP_USER, user);
  assert.equal(vars.SMTP_PASSWORD, password);
});

test('Une panne du coffre ne publie aucune valeur ni réponse brute', async () => {
  const vars = env();
  await assert.rejects(loadSmtpCredentials(vars, read, async (url, options) => {
    if (url.includes('/SMTP_PASSWORD?')) throw new Error('détail à masquer');
    return request(url, options);
  }), { message: 'Impossible de charger la paire SMTP SES depuis Infisical.' });
  assert.deepEqual(vars, env());
});
