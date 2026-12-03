const config = require('../config');
const logger = require('../utils/logger');

const enviarCorreo = async (destinatario, asunto, contenidoHtml) => {
  if (!config.BREVO_API_KEY) {
    throw new Error('La configuración de correo está incompleta (falta BREVO_API_KEY)');
  }

  try {
    const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': config.BREVO_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { email: config.EMAIL_FROM, name: 'StockIA' },
        to: [{ email: destinatario }],
        subject: asunto,
        htmlContent: contenidoHtml,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!respuesta.ok) {
      const detalle = await respuesta.text();
      throw new Error(`Brevo respondió ${respuesta.status}: ${detalle.slice(0, 200)}`);
    }
    return true;
  } catch (error) {
    logger.error(`Error enviando correo: ${error.message}`);
    throw error;
  }
};

module.exports = { enviarCorreo };
