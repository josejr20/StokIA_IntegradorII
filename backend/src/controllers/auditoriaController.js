const auditoriaService = require('../services/auditoriaService');
const { ErrorAuditoria } = auditoriaService;
const { AuditoriaDto } = require('../dtos/auditoriaDto');

const listar = async (req, res, next) => {
  try {
    const { rows, meta } = await auditoriaService.listar({
      usuario_id: req.query.usuario_id ?? req.query.usuario,
      entidad: req.query.entidad,
      accion: req.query.accion,
      fecha_desde: req.query.fecha_desde,
      fecha_hasta: req.query.fecha_hasta,
      orden: req.query.orden,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json({ data: rows.map((fila) => AuditoriaDto.fromModel(fila)), meta });
  } catch (error) {
    if (error instanceof ErrorAuditoria) return res.status(error.statusCode).json({ error: error.message });
    return next(error);
  }
};

const obtener = async (req, res, next) => {
  try {
    const registro = await auditoriaService.obtener(req.params.id);
    if (!registro) return res.status(404).json({ error: 'Registro de auditoría no encontrado' });
    return res.json({ data: AuditoriaDto.fromModel(registro) });
  } catch (error) {
    if (error instanceof ErrorAuditoria) return res.status(error.statusCode).json({ error: error.message });
    return next(error);
  }
};

const filtros = async (req, res, next) => {
  try {
    const { usuarios, entidades } = await auditoriaService.filtros();
    return res.json({
      data: {
        usuarios: usuarios.map((usuario) => ({
          id: usuario.id,
          nombre: [usuario.nombres, usuario.apellidos].filter(Boolean).join(' ').trim() || usuario.email,
          email: usuario.email,
        })),
        entidades,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const metodoNoPermitido = (req, res) => {
  res.set('Allow', 'GET, HEAD, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  return res.status(405).json({
    error: 'La auditoría es de solo lectura: no se permite modificar ni eliminar registros',
  });
};

module.exports = { listar, obtener, filtros, metodoNoPermitido };
