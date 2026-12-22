import { validateEnv } from './env.validation';

const valid = {
  DB_HOST: 'localhost',
  DB_PORT: '3307',
  DB_USERNAME: 'ybuddy',
  DB_PASSWORD: 'mot-de-passe-base',
  DB_DATABASE: 'ybuddy_db',
  JWT_SECRET: 'a'.repeat(64),
};

describe('validateEnv', () => {
  it('accepte une configuration complète', () => {
    expect(validateEnv(valid)).toBe(valid);
  });

  it('refuse un JWT_SECRET absent, court ou laissé à sa valeur d\'exemple', () => {
    for (const JWT_SECRET of [undefined, 'court', 'CHANGE_ME_GENERATE_A_STRONG_RANDOM_SECRET']) {
      expect(() => validateEnv({ ...valid, JWT_SECRET })).toThrow('JWT_SECRET');
    }
  });

  it('refuse un mot de passe administrateur faible', () => {
    expect(() => validateEnv({ ...valid, ADMIN_EMAIL: 'a@b.fr', ADMIN_PASSWORD: 'admin' })).toThrow('ADMIN_PASSWORD');
  });

  it('exige HTTPS en production', () => {
    expect(() => validateEnv({ ...valid, NODE_ENV: 'production', FRONTEND_URL: 'http://ybuddy.fr' })).toThrow('https');
  });
});
