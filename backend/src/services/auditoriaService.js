'use strict';

const { Op } = require('sequelize');

const LIMITE_MAXIMO = 200;
const MS_DIA = 24 * 60 * 60 * 1000;

class ErrorAuditoria extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorAuditoria';
    this.statusCode = 400;
  }
}

function entero(valor, nombre, predeterminado, maximo = Number.MAX_SAFE_INTEGER) {
  if (valor === undefined || valor === null || valor === '') return predeterminado;
  if (typeof valor !== 'string' && typeof valor !== 'number') {
    throw new ErrorAuditoria(`El filtro ${nombre} no es válido`);
  }
  const texto = String(valor);
  if (!/^\d+$/.test(texto)) throw new ErrorAuditoria(`El filtro ${nombre} no es válido`);
  const numero = Number(texto);
  if (!Number.isSafeInteger(numero) || numero < 1 || numero > maximo) {
    throw new ErrorAuditoria(`El filtro ${nombre} no es válido`);
  }
  return numero;
}

function validarFecha(valor, nombre) {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new ErrorAuditoria(`El filtro ${nombre} debe tener formato AAAA-MM-DD`);
  }
  const instante = Date.parse(`${valor}T00:00:00Z`);
  if (Number.isNaN(instante) || new Date(instante).toISOString().slice(0, 10) !== valor) {
    throw new ErrorAuditoria(`El filtro ${nombre} no es una fecha válida`);
  }
  return valor;
}

function textoOpcional(valor, nombre) {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string' || valor.trim().length > 100) {
    throw new ErrorAuditoria(`El filtro ${nombre} no es válido`);
  }
  return valor.trim() || null;
}

function inicioDiaPeru(fecha) {
  return new Date(`${fecha}T00:00:00-05:00`);
}

function siguienteFecha(fecha) {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + MS_DIA).toISOString().slice(0, 10);
}

function crearOpcionesListado(filtros = {}) {
  const usuarioId = entero(filtros.usuario_id, 'usuario_id', null);
  const page = entero(filtros.page, 'page', 1);
  const limit = entero(filtros.limit, 'limit', 20, LIMITE_MAXIMO);
  const orden = filtros.orden === undefined || filtros.orden === '' ? 'desc' : filtros.orden;
  if (typeof orden !== 'string' || !['asc', 'desc'].includes(orden.toLowerCase())) {
    throw new ErrorAuditoria('El filtro orden debe ser asc o desc');
  }

  const entidad = textoOpcional(filtros.entidad, 'entidad');
  const accion = textoOpcional(filtros.accion, 'accion');
  const desde = validarFecha(filtros.fecha_desde, 'fecha_desde');
  const hasta = validarFecha(filtros.fecha_hasta, 'fecha_hasta');
  if (desde && hasta && desde > hasta) {
    throw new ErrorAuditoria('La fecha inicial no puede ser posterior a la final');
  }

  const where = {};
  if (usuarioId) where.usuario_id = usuarioId;
  if (entidad) where.entidad = entidad;
  if (accion) where.accion = accion;
  if (desde || hasta) {
    where.fecha = {};
    if (desde) where.fecha[Op.gte] = inicioDiaPeru(desde);
    if (hasta) where.fecha[Op.lt] = inicioDiaPeru(siguienteFecha(hasta));
  }

  return { where, page, limit, orden: orden.toLowerCase() };
}

function modelos() {
  return require('../models');
}

async function listar(filtros = {}) {
  const opciones = crearOpcionesListado(filtros);
  const { Auditoria, Usuario } = modelos();
  const { count, rows } = await Auditoria.findAndCountAll({
    where: opciones.where,
    include: [{
      model: Usuario,
      as: 'usuario',
      attributes: ['id', 'nombres', 'apellidos', 'email'],
      required: false,
    }],
    order: [['fecha', opciones.orden], ['id', opciones.orden]],
    limit: opciones.limit,
    offset: (opciones.page - 1) * opciones.limit,
    distinct: true,
  });
  const total = Number(count);
  return {
    rows,
    meta: {
      page: opciones.page,
      limit: opciones.limit,
      total,
      totalPages: Math.ceil(total / opciones.limit),
      orden: opciones.orden,
    },
  };
}

async function obtener(id) {
  const idValido = entero(id, 'id', null);
  const { Auditoria, Usuario } = modelos();
  return Auditoria.findByPk(idValido, {
    include: [{
      model: Usuario,
      as: 'usuario',
      attributes: ['id', 'nombres', 'apellidos', 'email'],
      required: false,
    }],
  });
}

async function filtros() {
  const { Auditoria, Usuario } = modelos();
  const [usuarios, filasEntidades] = await Promise.all([
    Usuario.findAll({
      attributes: ['id', 'nombres', 'apellidos', 'email'],
      order: [['nombres', 'ASC'], ['apellidos', 'ASC']],
    }),
    Auditoria.findAll({
      attributes: ['entidad'],
      group: ['entidad'],
      order: [['entidad', 'ASC']],
      raw: true,
    }),
  ]);
  return { usuarios, entidades: filasEntidades.map((fila) => fila.entidad) };
}

module.exports = {
  ErrorAuditoria,
  crearOpcionesListado,
  filtros,
  listar,
  obtener,
};
