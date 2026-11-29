const { Router } = require('express');
const { autenticar } = require('../middleware/authJwt');
const { verificarPermiso } = require('../middleware/permission');
const {
  listar,
  obtener,
  filtros,
  metodoNoPermitido,
} = require('../controllers/auditoriaController');
const router = Router();
router.use(autenticar);
router.use(verificarPermiso('ver_auditoria'));

/**
 * @openapi
 * /api/auditoria:
 *   get:
 *     summary: Listar registros de auditoría
 *     tags: [Auditoria]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: usuario_id
 *         in: query
 *         schema: { type: integer }
 *         description: Filtrar por ID de usuario (también se acepta usuario)
 *       - name: entidad
 *         in: query
 *         schema: { type: string }
 *       - name: accion
 *         in: query
 *         schema: { type: string }
 *       - name: fecha_desde
 *         in: query
 *         schema: { type: string, format: date }
 *       - name: fecha_hasta
 *         in: query
 *         schema: { type: string, format: date }
 *       - name: orden
 *         in: query
 *         schema: { type: string, enum: [asc, desc], default: desc }
 *       - name: page
 *         in: query
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, minimum: 1, maximum: 200, default: 20 }
 *     responses:
 *       '200':
 *         description: Registros de auditoría paginados
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Auditoria'
 *                 meta:
 *                   type: object
 *                   properties:
 *                     page: { type: integer }
 *                     limit: { type: integer }
 *                     total: { type: integer }
 *                     totalPages: { type: integer }
 *                     orden: { type: string, enum: [asc, desc] }
 * /api/auditoria/filtros:
 *   get:
 *     summary: Obtener opciones de filtro de auditoría
 *     tags: [Auditoria]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       '200':
 *         description: Usuarios y entidades disponibles
 * /api/auditoria/{id}:
 *   get:
 *     summary: Obtener registro de auditoría por ID
 *     tags: [Auditoria]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       '200':
 *         description: Registro de auditoría encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Auditoria'
 *       '404':
 *         $ref: '#/components/responses/NotFoundError'
 */
router.get('/filtros', filtros);
router.get('/', listar);
router.get('/:id', obtener);
router.use(metodoNoPermitido);
module.exports = router;
