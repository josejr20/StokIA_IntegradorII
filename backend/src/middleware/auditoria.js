'use strict';

const { Auditoria } = require('../models');
const logger = require('../utils/logger');

const REDACTADO = '[REDACTADO]';
const CAMPO_SENSIBLE = /password|clave|token|secret|authorization|cookie/i;
const ACCIONES_POR_METODO = {
  POST: 'crear',
  PUT: 'editar',
  PATCH: 'editar',
  DELETE: 'eliminar',
};

function redactar(valor, campo = '') {
  if (CAMPO_SENSIBLE.test(campo)) return REDACTADO;
  if (Array.isArray(valor)) return valor.map((elemento) => redactar(elemento));
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([clave, contenido]) => [clave, redactar(contenido, clave)]),
    );
  }
  return valor;
}

async function crearAuditoria(usuarioId, accion, entidad, entidadId, detalle) {
  try {
    await Auditoria.create({
      usuario_id: usuarioId ?? null,
      accion,
      entidad,
      entidad_id: entidadId ?? null,
      detalle: detalle ?? null,
    });
  } catch (error) {
    logger.error(`Error al crear auditoría: ${error.message}`);
  }
}

function registrarAuditoria(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const verbo = ACCIONES_POR_METODO[req.method];
    const usuarioId = req.user?.id;
    if (verbo && usuarioId && res.statusCode >= 200 && res.statusCode < 300) {
      const segmentos = req.originalUrl.split('?')[0].split('/').filter(Boolean);
      const indiceApi = segmentos.indexOf('api');
      const entidad = segmentos[indiceApi + 1] || segmentos[0] || 'desconocida';
      const idRespuesta = body?.data?.id ?? body?.id;
      const idRuta = req.params?.id;
      const entidadIdTexto = idRespuesta ?? idRuta;
      const entidadId = entidadIdTexto !== undefined && /^\d+$/.test(String(entidadIdTexto))
        ? Number(entidadIdTexto)
        : null;
      const detalle = {
        metodo: req.method,
        ruta: req.path,
        cuerpo: redactar(req.body ?? {}),
      };
      void crearAuditoria(usuarioId, `${verbo}_${entidad}`, entidad, entidadId, detalle);
    }
    return originalJson(body);
  };
  return next();
}

module.exports = { crearAuditoria, registrarAuditoria };
