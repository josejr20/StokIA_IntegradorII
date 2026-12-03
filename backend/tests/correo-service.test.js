'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../src/config');

const servicePath = require.resolve('../src/services/correoService');

function cargarServicioNuevo() {
  delete require.cache[servicePath];
  return require(servicePath);
}

test('enviarCorreo usa la API de Brevo con los valores configurados', async () => {
  const originales = {
    apiKey: config.BREVO_API_KEY,
    from: config.EMAIL_FROM,
    fetch: global.fetch,
  };
  let solicitud;

  try {
    config.BREVO_API_KEY = 'brevo-test-key';
    config.EMAIL_FROM = 'stockia@example.com';
    global.fetch = async (url, opciones) => {
      solicitud = { url, opciones };
      return { ok: true };
    };

    const { enviarCorreo } = cargarServicioNuevo();
    assert.equal(await enviarCorreo('destino@example.com', 'Asunto', '<p>Contenido</p>'), true);
    assert.equal(solicitud.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(solicitud.opciones.method, 'POST');
    assert.equal(solicitud.opciones.headers['api-key'], 'brevo-test-key');
    assert.deepEqual(JSON.parse(solicitud.opciones.body), {
      sender: { email: 'stockia@example.com', name: 'StockIA' },
      to: [{ email: 'destino@example.com' }],
      subject: 'Asunto',
      htmlContent: '<p>Contenido</p>',
    });
  } finally {
    config.BREVO_API_KEY = originales.apiKey;
    config.EMAIL_FROM = originales.from;
    global.fetch = originales.fetch;
    delete require.cache[servicePath];
  }
});

test('enviarCorreo falla explícitamente si falta BREVO_API_KEY', async () => {
  const originalApiKey = config.BREVO_API_KEY;

  try {
    config.BREVO_API_KEY = '';
    const { enviarCorreo } = cargarServicioNuevo();
    await assert.rejects(enviarCorreo('destino@example.com', 'Asunto', '<p>Contenido</p>'), {
      message: 'La configuración de correo está incompleta (falta BREVO_API_KEY)',
    });
  } finally {
    config.BREVO_API_KEY = originalApiKey;
    delete require.cache[servicePath];
  }
});

test('enviarCorreo rechaza una clave SMTP antes de llamar a la API REST', async () => {
  const originalApiKey = config.BREVO_API_KEY;
  const originalFetch = global.fetch;
  let fetchLlamado = false;

  try {
    config.BREVO_API_KEY = 'xsmtpsib-test-key';
    global.fetch = async () => {
      fetchLlamado = true;
      return { ok: true };
    };
    const { enviarCorreo } = cargarServicioNuevo();
    await assert.rejects(enviarCorreo('destino@example.com', 'Asunto', '<p>Contenido</p>'), {
      message: 'BREVO_API_KEY contiene una clave SMTP; usa una clave API REST de Brevo',
    });
    assert.equal(fetchLlamado, false);
  } finally {
    config.BREVO_API_KEY = originalApiKey;
    global.fetch = originalFetch;
    delete require.cache[servicePath];
  }
});

test('enviarCorreo falla explícitamente si no hay remitente configurado', async () => {
  const originalApiKey = config.BREVO_API_KEY;
  const originalFrom = config.EMAIL_FROM;

  try {
    config.BREVO_API_KEY = 'brevo-test-key';
    config.EMAIL_FROM = '';
    const { enviarCorreo } = cargarServicioNuevo();
    await assert.rejects(enviarCorreo('destino@example.com', 'Asunto', '<p>Contenido</p>'), {
      message: 'La configuración de correo está incompleta (falta EMAIL_FROM)',
    });
  } finally {
    config.BREVO_API_KEY = originalApiKey;
    config.EMAIL_FROM = originalFrom;
    delete require.cache[servicePath];
  }
});

test('enviarCorreo reporta errores de la API de Brevo', async () => {
  const originalApiKey = config.BREVO_API_KEY;
  const originalFrom = config.EMAIL_FROM;
  const originalFetch = global.fetch;

  try {
    config.BREVO_API_KEY = 'brevo-test-key';
    config.EMAIL_FROM = 'stockia@example.com';
    global.fetch = async () => ({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    });
    const { enviarCorreo } = cargarServicioNuevo();
    await assert.rejects(enviarCorreo('destino@example.com', 'Asunto', '<p>Contenido</p>'), {
      message: 'Brevo respondió 401: Unauthorized',
    });
  } finally {
    config.BREVO_API_KEY = originalApiKey;
    config.EMAIL_FROM = originalFrom;
    global.fetch = originalFetch;
    delete require.cache[servicePath];
  }
});
