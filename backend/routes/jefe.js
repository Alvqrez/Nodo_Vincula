/** Reúne las operaciones de Vinculación sobre cuentas, proyectos, empresas, periodos, fuentes y estadísticas. */

const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { auth, requireRol } = require("../middleware");
const {
  validateRequest,
  schemas,
  errorHandler,
} = require("../middleware/validation");
const { createError, ERROR_CODES } = require("../utils/errorCodes");
const { logger } = require("../utils/logger");

const router = express.Router();

// SEGURIDAD FIX #3: Todas las rutas del jefe requieren rol "jefe"
// Antes: auth solo verificaba que el token fuera válido, cualquier rol podía acceder
const soloJefe = [auth, requireRol("jefe")];

// ── GET /api/jefe/dashboard ───────────────────────────────────────────────────
router.get("/dashboard", ...soloJefe, async (req, res) => {
  try {
    logger.logBusinessOperation("jefe_dashboard_access", req.user.id, {
      endpoint: "/dashboard",
    });

    const [[{ totalResidentes }]] = await db.execute(
      "SELECT COUNT(*) AS totalResidentes FROM residentes WHERE estado = 'activo'",
    );
    const [[{ empresasVinculadas }]] = await db.execute(
      "SELECT COUNT(*) AS empresasVinculadas FROM empresas",
    );
    const [[{ proyectosActivos }]] = await db.execute(
      "SELECT COUNT(*) AS proyectosActivos FROM proyectos WHERE estado IN ('desarrollo','revision')",
    );
    const [[{ reportesPendientes }]] = await db.execute(
      "SELECT COUNT(*) AS reportesPendientes FROM reportes WHERE estado IN ('Pendiente','En Revisión')",
    );
    const [topEmpresas] = await db.execute(
      `SELECT e.id, e.nombre, e.estado,
              COUNT(DISTINCT p.id) AS proyectos,
              COUNT(DISTINCT r.id) AS residentes
       FROM empresas e
       LEFT JOIN proyectos p ON p.empresa_id = e.id
       LEFT JOIN residentes r ON r.empresa_id = e.id AND r.estado = 'activo'
       GROUP BY e.id
       ORDER BY residentes DESC
       LIMIT 6`,
    );
    return res.json({
      ok: true,
      stats: {
        totalResidentes,
        empresasVinculadas,
        proyectosActivos,
        reportesPendientes,
      },
      topEmpresas,
    });
  } catch (err) {
    console.error("Error en /jefe/dashboard:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── GET /api/jefe/empresas ────────────────────────────────────────────────────
router.get("/empresas", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT e.id, e.nombre AS name, e.sector, e.ciudad, e.estado AS status,
              e.convenio_vencimiento AS convenio, e.contacto_nombre AS contactoNombre,
              e.contacto_email AS contactoEmail, e.contacto_telefono AS contactoTel,
              COUNT(DISTINCT r.id) AS residentes
       FROM empresas e
       LEFT JOIN residentes r ON r.empresa_id = e.id AND r.estado = 'activo'
       GROUP BY e.id ORDER BY e.nombre ASC`,
    );
    return res.json({ ok: true, empresas: rows });
  } catch (err) {
    console.error("Error en GET /jefe/empresas:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── POST /api/jefe/empresas ───────────────────────────────────────────────────
router.post("/empresas", ...soloJefe, async (req, res) => {
  const {
    name,
    sector,
    ciudad,
    convenio,
    contactoNombre,
    contactoEmail,
    contactoTel,
    status,
  } = req.body;
  if (!name?.trim())
    return res
      .status(400)
      .json({ ok: false, mensaje: "El nombre es requerido." });
  try {
    const newId = `emp_${Date.now()}`;
    await db.execute(
      `INSERT INTO empresas (id, nombre, sector, ciudad, estado, convenio_vencimiento, contacto_nombre, contacto_email, contacto_telefono)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        newId,
        name.trim(),
        sector || null,
        ciudad || null,
        status || "Nueva",
        convenio || null,
        contactoNombre || null,
        contactoEmail || null,
        contactoTel || null,
      ],
    );
    return res.json({ ok: true, id: newId });
  } catch (err) {
    console.error("Error en POST /jefe/empresas:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── PUT /api/jefe/empresas/:id ────────────────────────────────────────────────
router.put("/empresas/:id", ...soloJefe, async (req, res) => {
  const {
    name,
    sector,
    ciudad,
    convenio,
    contactoNombre,
    contactoEmail,
    contactoTel,
    status,
  } = req.body;
  if (!name?.trim())
    return res
      .status(400)
      .json({ ok: false, mensaje: "El nombre es requerido." });

  try {
    const [result] = await db.execute(
      `UPDATE empresas SET nombre=?, sector=?, ciudad=?, estado=?, convenio_vencimiento=?,
      contacto_nombre=?, contacto_email=?, contacto_telefono=? WHERE id=?`,
      [
        name.trim(),
        sector || null,
        ciudad || null,
        status || "Activa",
        convenio?.trim() ? convenio : null,
        contactoNombre || null,
        contactoEmail || null,
        contactoTel || null,
        req.params.id,
      ],
    );
    if (!result.affectedRows)
      return res
        .status(404)
        .json({ ok: false, mensaje: "Empresa no encontrada." });
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error en PUT /jefe/empresas/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── DELETE /api/jefe/empresas/:id ─────────────────────────────────────────────
router.delete("/empresas/:id", ...soloJefe, async (req, res) => {
  try {
    await db.execute("DELETE FROM empresas WHERE id = ?", [req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error en DELETE /jefe/empresas/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── GET /api/jefe/empresas/:id/residentes ─────────────────────────────────────
router.get("/empresas/:id/residentes", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT CONCAT(u.nombre,' ',u.apellidos) AS nombre,
              p.titulo AS proyecto,
              COALESCE(CONCAT(ua.nombre,' ',ua.apellidos), 'Sin asignar') AS asesor
       FROM residentes r
       JOIN usuarios u ON r.usuario_id = u.id
       LEFT JOIN proyectos p ON p.residente_id = r.id
         AND p.estado NOT IN ('concluido')
       LEFT JOIN asesores a ON r.asesor_id = a.id
       LEFT JOIN usuarios ua ON a.usuario_id = ua.id
       WHERE r.empresa_id = ? AND r.estado = 'activo'
       ORDER BY u.apellidos, u.nombre`,
      [req.params.id],
    );
    return res.json({ ok: true, residentes: rows });
  } catch (err) {
    console.error("Error en GET /jefe/empresas/:id/residentes:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── GET /api/jefe/proyectos ───────────────────────────────────────────────────
router.get("/proyectos", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT p.id, p.titulo AS title, LOWER(p.estado) AS phase, p.prioridad AS priority,
              p.tecnologias AS tags, p.descripcion AS description, e.nombre AS company,
              COALESCE((SELECT per.nombre FROM periodos per WHERE per.id = p.periodo), p.periodo) AS periodo,
              p.asesor_id AS asesorId, p.residente_id AS residenteId,
              CONCAT(u.nombre,' ',u.apellidos) AS asesor,
              CONCAT(ur.nombre,' ',ur.apellidos) AS residente,
              CONCAT(LEFT(ur.nombre,1),LEFT(ur.apellidos,1)) AS residenteIniciales,
              COALESCE(p.solicitud_avance, 0) AS solicitud_avance
       FROM proyectos p
       LEFT JOIN empresas e ON p.empresa_id = e.id
       LEFT JOIN asesores a ON p.asesor_id = a.id
       LEFT JOIN usuarios u ON a.usuario_id = u.id
       LEFT JOIN residentes res ON p.residente_id = res.id
       LEFT JOIN usuarios ur ON res.usuario_id = ur.id
       WHERE LOWER(p.estado) IN ('propuesto','desarrollo','revision','concluido')
       ORDER BY p.created_at DESC`,
    );
    return res.json({ ok: true, proyectos: rows });
  } catch (err) {
    console.error("Error en GET /jefe/proyectos:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── POST /api/jefe/proyectos ──────────────────────────────────────────────────
router.post("/proyectos", ...soloJefe, async (req, res) => {
  const {
    titulo,
    empresa_id,
    prioridad,
    estado,
    tecnologias,
    descripcion,
    periodo,
  } = req.body;
  if (!titulo?.trim())
    return res
      .status(400)
      .json({ ok: false, mensaje: "El título del proyecto es requerido." });
  const estadosValidos = ["propuesto", "desarrollo", "revision", "concluido"];
  const prioridadesValidas = ["Alta", "Media", "Baja"];
  const estadoFinal = estadosValidos.includes(estado) ? estado : "desarrollo";
  const prioridadFinal = prioridadesValidas.includes(prioridad)
    ? prioridad
    : "Media";
  try {
    const proyectoId = `p_${Date.now()}`;
    await db.execute(
      `INSERT INTO proyectos (id, titulo, descripcion, empresa_id, periodo, estado, prioridad, tecnologias)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        proyectoId,
        titulo.trim(),
        descripcion || null,
        empresa_id || null,
        periodo || null,
        estadoFinal,
        prioridadFinal,
        tecnologias || null,
      ],
    );
    return res.json({ ok: true, id: proyectoId });
  } catch (err) {
    console.error("Error en POST /jefe/proyectos:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── PUT /api/jefe/proyectos/:id ───────────────────────────────────────────────
router.put("/proyectos/:id", ...soloJefe, async (req, res) => {
  const { title, priority, tags } = req.body;
  if (!title?.trim())
    return res
      .status(400)
      .json({ ok: false, mensaje: "El título es requerido." });
  const prioridadesValidas = ["Alta", "Media", "Baja"];
  const prioridadFinal = prioridadesValidas.includes(priority)
    ? priority
    : "Media";
  try {
    await db.execute(
      "UPDATE proyectos SET titulo=?, prioridad=?, tecnologias=? WHERE id=?",
      [title.trim(), prioridadFinal, tags || null, req.params.id],
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error en PUT /jefe/proyectos/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── GET /api/jefe/asignacion/datos ────────────────────────────────────────────
router.get("/asignacion/datos", ...soloJefe, async (req, res) => {
  try {
    const [asesores] = await db.execute(
      `SELECT a.id, CONCAT(u.nombre,' ',u.apellidos) AS nombre, a.departamento,
              COUNT(DISTINCT p.id) AS activos, COALESCE(a.max_residentes, 10) AS cupo,
              (SELECT COUNT(*) FROM residentes r
               WHERE r.asesor_id = a.id AND r.estado = 'activo') AS residentes
       FROM asesores a
       JOIN usuarios u ON a.usuario_id = u.id
       LEFT JOIN proyectos p ON p.asesor_id = a.id AND p.estado IN ('desarrollo','revision')
       WHERE u.activo = TRUE
       GROUP BY a.id ORDER BY u.nombre ASC`,
    );
    const [residentes] = await db.execute(
      `SELECT r.id, CONCAT(u.nombre,' ',u.apellidos) AS nombre,
          r.num_control AS matricula, r.carrera
   FROM residentes r
   JOIN usuarios u ON r.usuario_id = u.id
   WHERE r.estado = 'activo'
     AND r.asesor_id IS NULL
     AND NOT EXISTS (
       SELECT 1 FROM proyectos p
       WHERE p.residente_id = r.id
         AND p.estado NOT IN ('concluido','cancelado')
     )
   ORDER BY u.nombre ASC`,
    );
    // Proyectos disponibles para asignar (sin asesor o sin residente aún)
    const [proyectos] = await db.execute(
      `SELECT p.id, p.titulo AS nombre, p.empresa_id,
              e.nombre AS empresa_nombre, p.periodo
       FROM proyectos p
       LEFT JOIN empresas e ON p.empresa_id = e.id
       WHERE p.residente_id IS NULL AND p.estado IN ('propuesto','desarrollo','revision')
       ORDER BY p.titulo ASC`,
    );
    return res.json({ ok: true, asesores, residentes, proyectos });
  } catch (err) {
    console.error("Error en GET /jefe/asignacion/datos:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

const conflicto = (mensaje) => Object.assign(new Error(mensaje), { status: 409 });

// Bloquea la fila del asesor hasta terminar la transacción, para que dos asignaciones
// simultáneas no rebasen el cupo. Solo cuenta a quienes lo tienen como asesor principal.
const reservarCupo = async (conexion, asesorId, residentesIds) => {
  const [[asesor]] = await conexion.execute(
    `SELECT CONCAT(u.nombre,' ',u.apellidos) AS nombre, u.activo, COALESCE(a.max_residentes, 10) AS cupo
     FROM asesores a JOIN usuarios u ON u.id = a.usuario_id
     WHERE a.id = ? FOR UPDATE`,
    [asesorId],
  );
  if (!asesor) throw Object.assign(new Error("Asesor no encontrado."), { status: 404 });
  if (!asesor.activo) throw conflicto(`${asesor.nombre} tiene la cuenta desactivada.`);
  const [actuales] = await conexion.execute(
    "SELECT id FROM residentes WHERE asesor_id = ? AND estado = 'activo'",
    [asesorId],
  );
  const total = new Set([...actuales.map((r) => r.id), ...residentesIds]).size;
  if (total > asesor.cupo && total > actuales.length)
    throw conflicto(
      `${asesor.nombre} ya tiene su cupo lleno (${actuales.length} de ${asesor.cupo}). Amplíalo en Administración o elige a otra persona.`,
    );
};

// Avisos guardados para el residente y sus asesores. Un fallo aquí no deshace la asignación.
const avisarEquipo = async (io, proyectoId, residente, asesores) => {
  try {
    const [[p]] = await db.execute(
      `SELECT p.titulo, r.usuario_id AS residenteUsuario, CONCAT(u.nombre,' ',u.apellidos) AS residente
       FROM proyectos p LEFT JOIN residentes r ON r.id = p.residente_id
       LEFT JOIN usuarios u ON u.id = r.usuario_id WHERE p.id = ?`,
      [proyectoId],
    );
    if (!p) return;
    if (residente && p.residenteUsuario)
      await notificarFuente(io, {
        usuarioId: p.residenteUsuario,
        tipo: "SISTEMA",
        titulo: residente,
        mensaje: `Proyecto: ${p.titulo}.`,
        icon: "users",
        actionScreen: "seguimiento",
        actionLabel: "Ver seguimiento",
      });
    for (const asesorId of asesores) {
      const [[a]] = await db.execute("SELECT usuario_id FROM asesores WHERE id = ?", [asesorId]);
      if (a)
        await notificarFuente(io, {
          usuarioId: a.usuario_id,
          tipo: "SISTEMA",
          titulo: "Nuevo proyecto asignado",
          mensaje: p.residente ? `${p.titulo}, con ${p.residente}.` : p.titulo,
          icon: "briefcase",
          actionScreen: "proyectos",
          actionLabel: "Ver proyectos",
        });
    }
  } catch (err) {
    console.error("No se pudo avisar al equipo:", err.message);
  }
};

// Helper functions para reducir complejidad
const validateAsignacionData = (data) => {
  // BUG FIX: usar let en lugar de const para permitir reasignación de asesorIds
  let { proyectoNombre, empresaId, asesorId, asesorIds, residentesIds } = data;

  if (!asesorIds?.length && asesorId) asesorIds = [asesorId];
  const asesorIdPrimario = asesorIds?.[0];

  if (
    !proyectoNombre?.trim() ||
    !empresaId ||
    !asesorIdPrimario ||
    !residentesIds?.length
  ) {
    throw createError(
      ERROR_CODES.VALIDATION.REQUIRED_FIELD,
      "Faltan datos requeridos.",
    );
  }

  return { asesorIds, asesorIdPrimario };
};

const createProyecto = async (conexion, data) => {
  const {
    proyectoNombre,
    empresaId,
    descripcion,
    asesorIdPrimario,
    residentesIds,
    periodo,
  } = data;
  const proyectoId = `p_${Date.now()}`;

  // BUG FIX: había 8 '?' pero solo 7 parámetros; estado y prioridad son literales hardcodeados
  await conexion.execute(
    `INSERT INTO proyectos (id, titulo, descripcion, empresa_id, asesor_id, residente_id, periodo, estado, prioridad)
     VALUES (?,?,?,?,?,?,?,'propuesto','Media')`,
    [
      proyectoId,
      proyectoNombre.trim(),
      descripcion || null,
      empresaId,
      asesorIdPrimario,
      residentesIds[0],
      periodo || null,
    ],
  );

  return proyectoId;
};

const assignResidentesToAsesor = async (conexion, proyectoId, residentesIds, asesorIdPrimario) => {
  for (const rId of residentesIds) {
    const [result] = await conexion.execute(
      `UPDATE residentes r JOIN proyectos p ON p.id = ?
       SET r.asesor_id = ?, r.empresa_id = COALESCE(p.empresa_id, r.empresa_id)
       WHERE r.id = ? AND r.asesor_id IS NULL AND r.estado = 'activo'`,
      [proyectoId, asesorIdPrimario, rId],
    );
    if (!result.affectedRows) throw Object.assign(new Error("El residente ya no está disponible."), { status: 409 });
  }
};

const assignAsesoresToProyecto = async (conexion, proyectoId, asesorIds) => {
  for (const aId of asesorIds) {
    await conexion.execute(
      "INSERT INTO proyecto_asesores (proyecto_id, asesor_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE asesor_id = asesor_id",
      [proyectoId, aId],
    );
  }
};

// ── Fechas límite de reportes por período ─────────────────────────────────────
// [tipo de reporte, columna en periodos, nombre para mensajes]
const FECHAS_REPORTE = [
  ["preliminar", "fecha_preliminar", "Reporte preliminar"],
  ["parcial1", "fecha_parcial1", "Reporte parcial 1"],
  ["parcial2", "fecha_parcial2", "Reporte parcial 2"],
  ["parcial3", "fecha_parcial3", "Reporte parcial 3"],
  ["final", "fecha_final", "Reporte final"],
];

// proyectos.periodo guarda el id del período (seed y asignación) o, en
// proyectos registrados a mano, su nombre (ej. "Ene-Jun 2026").
// Se busca primero por id y, si no hay, por nombre.
const obtenerFechasPeriodo = async (conexion, periodo) => {
  if (!periodo) return null;
  const [rows] = await conexion.execute(
    `SELECT ${FECHAS_REPORTE.map(
      ([, col]) => `DATE_FORMAT(${col}, '%Y-%m-%d') AS ${col}`,
    ).join(", ")}
     FROM periodos
     WHERE id = ? OR nombre = ?
     ORDER BY (id = ?) DESC
     LIMIT 1`,
    [periodo, periodo, periodo],
  );
  return rows[0] || null;
};

const createReportesForResidentes = async (conexion, residentesIds, periodo) => {
  // Sin período o sin fechas definidas, fecha_limite queda NULL ("Por definir").
  const fechasPeriodo = await obtenerFechasPeriodo(conexion, periodo);

  for (const rId of residentesIds) {
    for (let i = 0; i < FECHAS_REPORTE.length; i++) {
      const [tipo, col] = FECHAS_REPORTE[i];
      const [existing] = await conexion.execute(
        "SELECT id FROM reportes WHERE residente_id = ? AND tipo = ?",
        [rId, tipo],
      );
      if (existing.length === 0) {
        await conexion.execute(
          `INSERT INTO reportes (id, residente_id, tipo, fecha_limite, estado) VALUES (?, ?, ?, ?, 'Pendiente')`,
          [`REP-${rId}-${i + 1}`, rId, tipo, fechasPeriodo?.[col] || null],
        );
      }
    }
  }
};

// ── POST /api/jefe/asignacion ─────────────────────────────────────────────────
// Vinculación registra aquí la asignación a partir del proyecto, el residente y sus datos de periodo.
router.post("/asignacion", ...soloJefe, async (req, res) => {
  let conexion;
  try {
    logger.logBusinessOperation("jefe_asignacion_proyecto", req.user.id, {
      endpoint: "/asignacion",
      body: req.body,
    });

    let asesorIds = req.body.asesorIds || [];
    if (!asesorIds.length && req.body.asesorId) asesorIds = [req.body.asesorId];
    const asesorIdPrimario = asesorIds[0];

    if (!asesorIdPrimario || !req.body.residentesIds?.length) {
      return res
        .status(400)
        .json({ ok: false, mensaje: "Faltan asesor o residentes." });
    }

    conexion = await db.getConnection();
    await conexion.beginTransaction();
    await reservarCupo(conexion, asesorIdPrimario, req.body.residentesIds);
    let proyectoId;

    if (req.body.proyectoId) {
      // ── Usar proyecto EXISTENTE: solo actualizar asesor y residente ──
      proyectoId = req.body.proyectoId;
      const [actualizado] = await conexion.execute(
        `UPDATE proyectos SET asesor_id = ?, residente_id = ? WHERE id = ? AND residente_id IS NULL AND estado <> 'concluido'`,
        [asesorIdPrimario, req.body.residentesIds[0], proyectoId],
      );
      if (!actualizado.affectedRows) {
        await conexion.rollback();
        return res.status(409).json({ ok: false, mensaje: "El proyecto ya no está disponible." });
      }
    } else {
      // ── Flujo original: crear proyecto nuevo ──
      const { asesorIds: aIds, asesorIdPrimario: aIdP } =
        validateAsignacionData(req.body);
      asesorIds = aIds;
      proyectoId = await createProyecto(conexion, {
        ...req.body,
        asesorIdPrimario: aIdP,
      });
    }

    await assignResidentesToAsesor(conexion, proyectoId, req.body.residentesIds, asesorIdPrimario);
    await assignAsesoresToProyecto(conexion, proyectoId, asesorIds);
    // El período se lee del proyecto ya guardado (sirve para proyecto nuevo o existente)
    const [[proyectoAsignado]] = await conexion.execute(
      "SELECT periodo FROM proyectos WHERE id = ?",
      [proyectoId],
    );
    await createReportesForResidentes(
      conexion,
      req.body.residentesIds,
      proyectoAsignado?.periodo || null,
    );

    await conexion.commit();
    logger.logAudit("ASIGNACION_PROYECTO", req.user.id, proyectoId, {
      asesorIdPrimario,
      residentesCount: req.body.residentesIds.length,
    });
    await avisarEquipo(req.app.get("io"), proyectoId, "Ya tienes asesor y proyecto", asesorIds);

    return res.json({ ok: true, id: proyectoId });
  } catch (err) {
    if (conexion) await conexion.rollback();
    if (err.status) return res.status(err.status).json({ ok: false, mensaje: err.message });
    logger.logAppError(err, req, { asignacion: true });
    return errorHandler(err, req, res, () => {});
  } finally {
    conexion?.release();
  }
});

// ── POST /api/jefe/proyectos/:id/asesores ────────────────────────────────────
// Cambia al asesor principal. El residente del proyecto pasa con el nuevo asesor y el
// anterior deja de tener acceso; los asesores de apoyo se conservan.
router.post("/proyectos/:id/asesores", ...soloJefe, async (req, res) => {
  const { asesorId } = req.body;
  const proyectoId = req.params.id;
  if (!asesorId)
    return res.status(400).json({ ok: false, mensaje: "asesorId requerido." });
  let conexion;
  try {
    conexion = await db.getConnection();
    await conexion.beginTransaction();
    const [[proyecto]] = await conexion.execute(
      "SELECT titulo, asesor_id, residente_id FROM proyectos WHERE id = ? FOR UPDATE",
      [proyectoId],
    );
    if (!proyecto) throw Object.assign(new Error("Proyecto no encontrado."), { status: 404 });

    await reservarCupo(conexion, asesorId, proyecto.residente_id ? [proyecto.residente_id] : []);
    await conexion.execute("UPDATE proyectos SET asesor_id = ? WHERE id = ?", [asesorId, proyectoId]);
    if (proyecto.residente_id)
      await conexion.execute("UPDATE residentes SET asesor_id = ? WHERE id = ?", [asesorId, proyecto.residente_id]);
    if (proyecto.asesor_id && proyecto.asesor_id !== asesorId)
      await conexion.execute(
        "DELETE FROM proyecto_asesores WHERE proyecto_id = ? AND asesor_id = ?",
        [proyectoId, proyecto.asesor_id],
      );
    await conexion.execute(
      "INSERT INTO proyecto_asesores (proyecto_id, asesor_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE asesor_id = asesor_id",
      [proyectoId, asesorId],
    );
    await conexion.commit();

    const io = req.app.get("io");
    io?.emit("asesor_asignado", { proyectoId, asesorId });
    if (proyecto.asesor_id !== asesorId)
      await avisarEquipo(io, proyectoId, "Cambió tu asesor", [asesorId]);
    return res.json({ ok: true, mensaje: "Asesor actualizado." });
  } catch (err) {
    if (conexion) await conexion.rollback();
    if (err.status) return res.status(err.status).json({ ok: false, mensaje: err.message });
    console.error("Error en POST /jefe/proyectos/:id/asesores:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  } finally {
    conexion?.release();
  }
});

// ── PUT /api/jefe/proyectos/:id/aprobar-avance ────────────────────────────────
router.put("/proyectos/:id/aprobar-avance", ...soloJefe, async (req, res) => {
  const phases = ["propuesto", "desarrollo", "revision", "concluido"];
  const proyectoId = req.params.id;
  try {
    const [rows] = await db.execute(
      "SELECT estado, solicitud_avance, titulo FROM proyectos WHERE id = ?",
      [proyectoId],
    );
    if (!rows.length)
      return res
        .status(404)
        .json({ ok: false, mensaje: "Proyecto no encontrado." });
    const { estado, solicitud_avance, titulo } = rows[0];
    if (!solicitud_avance)
      return res.status(400).json({
        ok: false,
        mensaje: "El proyecto no tiene solicitud de avance pendiente.",
      });
    const idx = phases.indexOf(estado);
    if (idx < 0 || idx >= phases.length - 1)
      return res
        .status(400)
        .json({ ok: false, mensaje: "El proyecto ya está en la fase final." });
    const nuevoEstado = phases[idx + 1];
    await db.execute(
      "UPDATE proyectos SET estado = ?, solicitud_avance = 0 WHERE id = ?",
      [nuevoEstado, proyectoId],
    );

    // Emitir en tiempo real: el Asesor verá el cambio de fase sin recargar
    const io = req.app.get("io");
    if (io) {
      io.emit("proyecto_fase_aprobada", {
        proyectoId,
        faseAnterior: estado,
        nuevaFase: nuevoEstado,
        titulo,
      });
    }

    // Avisa al asesor y al residente del proyecto.
    const [equipo] = await db.execute(
      `SELECT a.usuario_id AS id FROM proyectos p JOIN asesores a ON a.id = p.asesor_id WHERE p.id = ?
       UNION SELECT r.usuario_id FROM proyectos p JOIN residentes r ON r.id = p.residente_id WHERE p.id = ?`,
      [proyectoId, proyectoId],
    );
    const fases = { desarrollo: "desarrollo", revision: "revisión", concluido: "concluido" };
    for (const persona of equipo)
      await notificarFuente(io, {
        usuarioId: persona.id,
        tipo: "AVANCE",
        titulo: "El proyecto cambió de fase",
        mensaje: `"${titulo}" pasó a ${fases[nuevoEstado]}.`,
        icon: "trending-up",
        actionScreen: "proyectos",
        actionLabel: "Ver proyecto",
      });

    return res.json({ ok: true, nuevoEstado, mensaje: "Avance aprobado." });
  } catch (err) {
    console.error("Error en PUT /jefe/proyectos/:id/aprobar-avance:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── Fuentes del proyecto (el residente las declara en /api/fuentes) ───────────
const {
  notificarSinBloquear: notificarFuente,
} = require("../utils/notificacionPersistente");

// ── GET /api/jefe/fuentes ─────────────────────────────────────────────────────
// Campos originales + numControl, fechaRevision y revisadoPor (aditivos).
router.get("/fuentes", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT f.id, CONCAT(u.nombre,' ',u.apellidos) AS nombre,
              r.carrera, r.num_control AS numControl,
              f.tipo AS tipoFuente, f.descripcion AS fuenteDeclarada,
              f.estado, f.observaciones AS motivoRechazo,
              f.fecha_revision AS fechaRevision,
              CONCAT(ur.nombre,' ',ur.apellidos) AS revisadoPor
       FROM fuentes_informacion f
       JOIN residentes r ON f.residente_id = r.id
       JOIN usuarios u ON r.usuario_id = u.id
       LEFT JOIN usuarios ur ON f.revisado_por = ur.id
       ORDER BY FIELD(f.estado,'Pendiente','Rechazada','Validada'), f.id DESC`,
    );
    const fuentes = rows.map((f) => ({
      ...f,
      fechaRevision: f.fechaRevision
        ? new Date(f.fechaRevision).toISOString().split("T")[0]
        : null,
    }));
    return res.json({ ok: true, fuentes });
  } catch (err) {
    console.error("Error en GET /jefe/fuentes:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── PUT /api/jefe/fuentes/:id ─────────────────────────────────────────────────
// El resultado de la revisión se guarda en la fuente presentada por el residente.
router.put("/fuentes/:id", ...soloJefe, async (req, res) => {
  const { estado } = req.body;
  const observaciones = String(req.body?.observaciones || "").trim();
  if (!["Validada", "Rechazada"].includes(estado))
    return res.status(400).json({ ok: false, mensaje: "Estado inválido." });
  if (estado === "Rechazada" && !observaciones)
    return res.status(400).json({
      ok: false,
      mensaje:
        "Escribe el motivo del rechazo para que el residente sepa qué corregir.",
    });
  try {
    const [rows] = await db.execute(
      `SELECT f.id, r.usuario_id AS residenteUsuarioId
       FROM fuentes_informacion f
       JOIN residentes r ON f.residente_id = r.id
       WHERE f.id = ?`,
      [req.params.id],
    );
    if (!rows.length)
      return res
        .status(404)
        .json({ ok: false, mensaje: "No se encontró esa fuente." });

    await db.execute(
      "UPDATE fuentes_informacion SET estado=?, revisado_por=?, fecha_revision=CURDATE(), observaciones=? WHERE id=?",
      [estado, req.user.id, observaciones || null, req.params.id],
    );

    const validada = estado === "Validada";
    await notificarFuente(req.app.get("io"), {
      usuarioId: rows[0].residenteUsuarioId,
      tipo: "REVISION",
      titulo: validada ? "Tu fuente fue validada" : "Tu fuente fue rechazada",
      mensaje: validada
        ? "Vinculación validó la fuente de tu proyecto."
        : `Motivo: ${observaciones}`,
      icon: validada ? "check-circle" : "x-circle",
      iconColor: validada ? "#10B981" : "#EF4444",
      iconBg: validada ? "#D1FAE5" : "#FEE2E2",
      actionScreen: "fuente-proyecto",
      actionLabel: validada ? "Ver fuente" : "Corregir fuente",
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("Error en PUT /jefe/fuentes/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── GET /api/jefe/usuarios-registrados ───────────────────────────────────────
router.get("/usuarios-registrados", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT u.id, u.nombre, u.apellidos, u.correo, u.rol, u.created_at AS fecha
       FROM usuarios u WHERE u.rol IN ('residente', 'asesor')
       ORDER BY u.created_at DESC LIMIT 20`,
    );
    const usuarios = rows.map((u) => ({
      id: u.id,
      nombre: `${u.nombre} ${u.apellidos}`,
      correo: u.correo,
      rol: u.rol,
      fecha: new Date(u.fecha).toLocaleDateString("es-MX"),
    }));
    return res.json({ ok: true, usuarios });
  } catch (err) {
    console.error("Error en GET /jefe/usuarios-registrados:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── POST /api/jefe/registrar-usuario ─────────────────────────────────────────
// El registro crea una cuenta y los datos del perfil que corresponden a su rol.
router.post("/registrar-usuario", ...soloJefe, async (req, res) => {
  const {
    rol,
    nombre,
    apellidos,
    correo,
    password,
    numControl,
    carrera,
    semestre,
    departamento,
    numEmpleado,
  } = req.body;

  if (!["residente", "asesor"].includes(rol))
    return res.status(400).json({
      ok: false,
      mensaje: "Rol inválido. Debe ser 'residente' o 'asesor'.",
    });
  if (!nombre?.trim() || !apellidos?.trim() || !correo?.trim() || !password)
    return res.status(400).json({
      ok: false,
      mensaje: "Nombre, apellidos, correo y contraseña son requeridos.",
    });

  // SEGURIDAD FIX #10: Aumentado mínimo de contraseña de 6 a 8 caracteres
  if (password.length < 8)
    return res.status(400).json({
      ok: false,
      mensaje: "La contraseña debe tener al menos 8 caracteres.",
    });

  // Validación básica de formato de correo
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(correo.trim()))
    return res
      .status(400)
      .json({ ok: false, mensaje: "El formato del correo no es válido." });

  let conexion;
  try {
    const [existing] = await db.execute(
      "SELECT id FROM usuarios WHERE correo = ?",
      [correo.trim().toLowerCase()],
    );
    if (existing.length)
      return res
        .status(409)
        .json({ ok: false, mensaje: "Ya existe un usuario con ese correo." });

    const userId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const passHash = await bcrypt.hash(password, 10);

    conexion = await db.getConnection();
    await conexion.beginTransaction();
    await conexion.execute(
      `INSERT INTO usuarios (id, nombre, apellidos, correo, password_hash, rol, activo)
       VALUES (?,?,?,?,?,?,1)`,
      [
        userId,
        nombre.trim(),
        apellidos.trim(),
        correo.trim().toLowerCase(),
        passHash,
        rol,
      ],
    );

    if (rol === "residente") {
      const resId = `res_${Date.now()}`;
      await conexion.execute(
        `INSERT INTO residentes (id, usuario_id, num_control, carrera, semestre) VALUES (?,?,?,?,?)`,
        [
          resId,
          userId,
          numControl?.trim() || null,
          carrera || null,
          semestre || null,
        ],
      );
    } else if (rol === "asesor") {
      const asesorId = `ase_${Date.now()}`;
      await conexion.execute(
        `INSERT INTO asesores (id, usuario_id, departamento, num_empleado) VALUES (?,?,?,?)`,
        [asesorId, userId, departamento || null, numEmpleado?.trim() || null],
      );
    }

    await conexion.commit();
    return res.json({
      ok: true,
      id: userId,
      mensaje: `${rol === "residente" ? "Residente" : "Asesor"} registrado correctamente.`,
    });
  } catch (err) {
    if (conexion) await conexion.rollback();
    if (err.code === "ER_DUP_ENTRY")
      return res
        .status(409)
        .json({ ok: false, mensaje: "Ese correo o número de control ya está registrado." });
    console.error("Error en POST /jefe/registrar-usuario:", err);
    return res
      .status(500)
      .json({ ok: false, mensaje: "Error interno al registrar usuario." });
  } finally {
    conexion?.release();
  }
});

// ── GET /api/jefe/estadisticas-por-periodo ─────────────────────────────────────
router.get("/estadisticas-por-periodo", ...soloJefe, async (req, res) => {
  try {
    const { periodo } = req.query;
    const [periodos] = await db.execute(
      "SELECT DISTINCT periodo FROM proyectos WHERE periodo IS NOT NULL ORDER BY periodo DESC",
    );
    const periodoSeleccionado = periodo || periodos[0]?.periodo;
    if (!periodoSeleccionado)
      return res.json({ ok: true, periodos: [], estadisticas: null });

    const [[{ totalResidentes }]] = await db.execute(
      "SELECT COUNT(DISTINCT p.residente_id) AS totalResidentes FROM proyectos p WHERE p.periodo = ?",
      [periodoSeleccionado],
    );
    const [[{ totalEmpresas }]] = await db.execute(
      "SELECT COUNT(DISTINCT p.empresa_id) AS totalEmpresas FROM proyectos p WHERE p.periodo = ?",
      [periodoSeleccionado],
    );
    const [[{ proyectosActivos }]] = await db.execute(
      "SELECT COUNT(*) AS proyectosActivos FROM proyectos p WHERE p.periodo = ? AND p.estado IN ('desarrollo','revision')",
      [periodoSeleccionado],
    );
    const [empresasPeriodo] = await db.execute(
      `SELECT e.id, e.nombre, COUNT(DISTINCT p.residente_id) AS residentes
       FROM empresas e JOIN proyectos p ON p.empresa_id = e.id AND p.periodo = ?
       GROUP BY e.id ORDER BY residentes DESC`,
      [periodoSeleccionado],
    );
    const [alumnosPorProyecto] = await db.execute(
      `SELECT p.id, p.titulo, COUNT(DISTINCT p.residente_id) AS alumnos
       FROM proyectos p WHERE p.periodo = ? GROUP BY p.id ORDER BY alumnos DESC`,
      [periodoSeleccionado],
    );
    return res.json({
      ok: true,
      periodos,
      periodoSeleccionado,
      estadisticas: { totalResidentes, totalEmpresas, proyectosActivos },
      empresasPeriodo,
      alumnosPorProyecto,
    });
  } catch (err) {
    console.error("Error en GET /jefe/estadisticas-por-periodo:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ── GET /api/jefe/porcentaje-cumplimiento ─────────────────────────────────────
router.get("/porcentaje-cumplimiento", ...soloJefe, async (req, res) => {
  try {
    const { periodo } = req.query;
    const [cumplimiento] = await db.execute(
      `SELECT e.id, e.nombre,
              COUNT(DISTINCT r.id) AS total_reportes,
              SUM(CASE WHEN r.estado IN ('Entregado','En Revisión','Aprobado') THEN 1 ELSE 0 END) AS reportes_entregados,
              ROUND(SUM(CASE WHEN r.estado IN ('Entregado','En Revisión','Aprobado') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(DISTINCT r.id), 0), 2) AS porcentaje_cumplimiento
       FROM empresas e
       LEFT JOIN proyectos p ON p.empresa_id = e.id ${periodo ? "AND p.periodo = ?" : ""}
       LEFT JOIN residentes res ON p.residente_id = res.id
       LEFT JOIN reportes r ON res.id = r.residente_id
       WHERE e.id IN (SELECT DISTINCT empresa_id FROM proyectos ${periodo ? "WHERE periodo = ?" : ""})
       GROUP BY e.id, e.nombre
       ORDER BY porcentaje_cumplimiento DESC`,
      periodo ? [periodo, periodo] : [],
    );
    return res.json({ ok: true, cumplimiento });
  } catch (err) {
    console.error("Error en GET /jefe/porcentaje-cumplimiento:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ─────────────────────────────────────────────
// GRÁFICA DASHBOARD — REPORTES ENTREGADOS
// ─────────────────────────────────────────────
router.get("/grafica-reportes", ...soloJefe, async (_, res) => {
  try {
    // Residentes con al menos un reporte entregado
    const [entregadosRows] = await db.query(`
      SELECT COUNT(DISTINCT residente_id) AS total
      FROM reportes
      WHERE estado IN ('Entregado', 'En Revisión', 'Aprobado')
    `);

    // Total de residentes
    const [residentesRows] = await db.query(`
      SELECT COUNT(*) AS total
      FROM residentes
    `);

    const entregados = entregadosRows[0]?.total || 0;
    const totalResidentes = residentesRows[0]?.total || 0;

    const pendientes = totalResidentes - entregados;

    res.json({
      ok: true,
      entregados,
      pendientes,
      totalResidentes,
    });
  } catch (error) {
    console.error("Error obteniendo gráfica:", error);

    res.status(500).json({
      ok: false,
      message: "Error obteniendo datos de gráfica",
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// ── ADMIN: Residentes ────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

router.get("/admin/residentes", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT r.id, CONCAT(u.nombre,' ',u.apellidos) AS nombre, u.correo,
              r.num_control, r.carrera, r.semestre, r.estado,
              CONCAT(ua.nombre,' ',ua.apellidos) AS asesor_nombre,
              e.nombre AS empresa_nombre,
              p.titulo AS proyecto_titulo
       FROM residentes r
       JOIN usuarios u ON r.usuario_id = u.id
       LEFT JOIN asesores a ON r.asesor_id = a.id
       LEFT JOIN usuarios ua ON a.usuario_id = ua.id
       LEFT JOIN empresas e ON r.empresa_id = e.id
       LEFT JOIN proyectos p ON p.residente_id = r.id
         AND p.estado NOT IN ('concluido','cancelado')
       ORDER BY u.apellidos, u.nombre ASC`,
    );
    return res.json({ ok: true, residentes: rows });
  } catch (err) {
    console.error("Error GET /admin/residentes:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.put("/admin/residentes/:id", ...soloJefe, async (req, res) => {
  const { carrera, semestre, estado } = req.body;
  const estadosValidos = ["activo", "completado", "baja"];
  if (estado && !estadosValidos.includes(estado))
    return res.status(400).json({ ok: false, mensaje: "Estado inválido." });
  try {
    await db.execute(
      "UPDATE residentes SET carrera=?, semestre=?, estado=? WHERE id=?",
      [carrera || null, semestre || null, estado || "activo", req.params.id],
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error PUT /admin/residentes/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// ── ADMIN: Asesores ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

router.get("/admin/asesores", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT a.id, CONCAT(u.nombre,' ',u.apellidos) AS nombre, u.correo,
              u.activo, a.departamento, a.num_empleado, a.max_residentes,
              (SELECT COUNT(*) FROM residentes r
               WHERE r.asesor_id = a.id AND r.estado = 'activo') AS residentes,
              COUNT(DISTINCT p.id) AS proyectos_activos
       FROM asesores a
       JOIN usuarios u ON a.usuario_id = u.id
       LEFT JOIN proyectos p ON p.asesor_id = a.id AND p.estado IN ('desarrollo','revision')
       GROUP BY a.id ORDER BY u.apellidos, u.nombre ASC`,
    );
    return res.json({ ok: true, asesores: rows });
  } catch (err) {
    console.error("Error GET /admin/asesores:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.put("/admin/asesores/:id", ...soloJefe, async (req, res) => {
  const { departamento, num_empleado, max_residentes } = req.body;
  try {
    await db.execute(
      "UPDATE asesores SET departamento=?, num_empleado=?, max_residentes=? WHERE id=?",
      [
        departamento || null,
        num_empleado || null,
        max_residentes || 10,
        req.params.id,
      ],
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error PUT /admin/asesores/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.put("/admin/asesores/:id/toggle", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      "SELECT u.id AS uid, u.activo FROM asesores a JOIN usuarios u ON a.usuario_id=u.id WHERE a.id=?",
      [req.params.id],
    );
    if (!rows.length)
      return res
        .status(404)
        .json({ ok: false, mensaje: "Asesor no encontrado." });
    const nuevoActivo = rows[0].activo ? 0 : 1;
    await db.execute("UPDATE usuarios SET activo=? WHERE id=?", [
      nuevoActivo,
      rows[0].uid,
    ]);
    if (!nuevoActivo) req.app.get("io")?.in(`user_${rows[0].uid}`).disconnectSockets(true);
    return res.json({ ok: true, activo: nuevoActivo });
  } catch (err) {
    console.error("Error PUT /admin/asesores/:id/toggle:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// ── ADMIN: Períodos ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

// Acepta "AAAA-MM-DD" (o un ISO que empiece así) y devuelve "AAAA-MM-DD",
// o null si no es una fecha real.
const normalizarFecha = (valor) => {
  if (valor === undefined || valor === null) return null;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T)/.exec(String(valor).trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(y, mo - 1, d));
  if (
    f.getUTCFullYear() !== y ||
    f.getUTCMonth() !== mo - 1 ||
    f.getUTCDate() !== d
  )
    return null;
  return `${m[1]}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

// Las 5 fechas son opcionales. Las que se capturen deben quedar dentro del
// período y en orden: preliminar < parcial 1 < parcial 2 < parcial 3 < final.
const validarFechasReporte = (body, fechaInicio, fechaFin) => {
  const inicio = normalizarFecha(fechaInicio);
  const fin = normalizarFecha(fechaFin);
  const fechas = {};
  let anterior = null;
  for (const [, col, label] of FECHAS_REPORTE) {
    const raw = body?.[col];
    if (raw === undefined || raw === null || String(raw).trim() === "") {
      fechas[col] = null;
      continue;
    }
    const fecha = normalizarFecha(raw);
    if (!fecha)
      return { error: `${label}: escribe la fecha como AAAA-MM-DD.` };
    if (!inicio || !fin)
      return {
        error:
          "Revisa la fecha de inicio y la de fin del período (AAAA-MM-DD).",
      };
    if (fecha < inicio || fecha > fin)
      return {
        error: `${label}: la fecha debe quedar dentro del período (${inicio} a ${fin}).`,
      };
    if (anterior && fecha <= anterior.fecha)
      return {
        error: `${label}: la fecha debe ser posterior a la del ${anterior.label.toLowerCase()} (${anterior.fecha}).`,
      };
    anterior = { fecha, label };
    fechas[col] = fecha;
  }
  return { fechas };
};

router.get("/periodos", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT p.id, p.nombre, p.fecha_inicio, p.fecha_fin, p.descripcion, p.estado,
              ${FECHAS_REPORTE.map(
                ([, col]) => `DATE_FORMAT(p.${col}, '%Y-%m-%d') AS ${col}`,
              ).join(", ")},
              COUNT(DISTINCT ep.empresa_id) AS num_empresas
       FROM periodos p
       LEFT JOIN empresa_periodos ep ON ep.periodo_id = p.id
       GROUP BY p.id ORDER BY p.fecha_inicio DESC`,
    );
    return res.json({ ok: true, periodos: rows });
  } catch (err) {
    console.error("Error GET /periodos:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.post("/periodos", ...soloJefe, async (req, res) => {
  const { nombre, fecha_inicio, fecha_fin, descripcion, estado } = req.body;
  if (!nombre?.trim() || !fecha_inicio || !fecha_fin)
    return res
      .status(400)
      .json({ ok: false, mensaje: "Nombre y fechas son requeridos." });
  const { fechas, error } = validarFechasReporte(
    req.body,
    fecha_inicio,
    fecha_fin,
  );
  if (error) return res.status(400).json({ ok: false, mensaje: error });
  try {
    const id = `per_${Date.now()}`;
    await db.execute(
      `INSERT INTO periodos (id, nombre, fecha_inicio, fecha_fin, descripcion, estado,
         fecha_preliminar, fecha_parcial1, fecha_parcial2, fecha_parcial3, fecha_final)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        nombre.trim(),
        fecha_inicio,
        fecha_fin,
        descripcion || null,
        estado || "planificado",
        ...FECHAS_REPORTE.map(([, col]) => fechas[col]),
      ],
    );
    return res.json({ ok: true, id });
  } catch (err) {
    console.error("Error POST /periodos:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.put("/periodos/:id", ...soloJefe, async (req, res) => {
  const { nombre, fecha_inicio, fecha_fin, descripcion, estado } = req.body;
  if (!nombre?.trim() || !fecha_inicio || !fecha_fin)
    return res
      .status(400)
      .json({ ok: false, mensaje: "Nombre y fechas son requeridos." });
  const { fechas, error } = validarFechasReporte(
    req.body,
    fecha_inicio,
    fecha_fin,
  );
  if (error) return res.status(400).json({ ok: false, mensaje: error });
  try {
    const [prev] = await db.execute(
      "SELECT nombre FROM periodos WHERE id = ?",
      [req.params.id],
    );
    if (!prev.length)
      return res
        .status(404)
        .json({ ok: false, mensaje: "Período no encontrado." });

    await db.execute(
      `UPDATE periodos SET nombre=?, fecha_inicio=?, fecha_fin=?, descripcion=?, estado=?,
         fecha_preliminar=?, fecha_parcial1=?, fecha_parcial2=?, fecha_parcial3=?, fecha_final=?
       WHERE id=?`,
      [
        nombre.trim(),
        fecha_inicio,
        fecha_fin,
        descripcion || null,
        estado || "planificado",
        ...FECHAS_REPORTE.map(([, col]) => fechas[col]),
        req.params.id,
      ],
    );

    // Lleva las fechas capturadas a los reportes que aún no se entregan
    // (estado 'Pendiente') de los residentes con proyecto en este período.
    // Los reportes entregados o revisados conservan su fecha. Una fecha que
    // se deja vacía no borra la que ya tenga un reporte.
    let reportesActualizados = 0;
    const definidas = FECHAS_REPORTE.filter(([, col]) => fechas[col]);
    if (definidas.length) {
      const claves = [
        ...new Set([req.params.id, prev[0].nombre, nombre.trim()]),
      ];
      const [upd] = await db.execute(
        `UPDATE reportes r
         JOIN proyectos p ON p.residente_id = r.residente_id
         SET r.fecha_limite = CASE r.tipo
           ${definidas.map(() => "WHEN ? THEN ?").join(" ")}
           ELSE r.fecha_limite END
         WHERE r.estado = 'Pendiente'
           AND p.periodo IN (${claves.map(() => "?").join(",")})`,
        [
          ...definidas.flatMap(([tipo, col]) => [tipo, fechas[col]]),
          ...claves,
        ],
      );
      reportesActualizados = upd.affectedRows;
    }

    return res.json({ ok: true, reportesActualizados });
  } catch (err) {
    console.error("Error PUT /periodos/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.delete("/periodos/:id", ...soloJefe, async (req, res) => {
  try {
    const [ep] = await db.execute(
      "SELECT COUNT(*) AS c FROM empresa_periodos WHERE periodo_id=?",
      [req.params.id],
    );
    if (ep[0].c > 0)
      return res.status(400).json({
        ok: false,
        mensaje: "El período tiene empresas asociadas. Elimínalas primero.",
      });
    await db.execute("DELETE FROM periodos WHERE id=?", [req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error DELETE /periodos/:id:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// ── ADMIN: Empresas por Período ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

router.get("/periodos/:id/empresas", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT e.id, e.nombre, e.sector, e.ciudad, e.estado
       FROM empresa_periodos ep
       JOIN empresas e ON ep.empresa_id = e.id
       WHERE ep.periodo_id = ?
       ORDER BY e.nombre ASC`,
      [req.params.id],
    );
    return res.json({ ok: true, empresas: rows });
  } catch (err) {
    console.error("Error GET /periodos/:id/empresas:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.post("/periodos/:id/empresas", ...soloJefe, async (req, res) => {
  const { empresa_id } = req.body;
  if (!empresa_id)
    return res
      .status(400)
      .json({ ok: false, mensaje: "empresa_id requerido." });
  try {
    await db.execute(
      "INSERT IGNORE INTO empresa_periodos (periodo_id, empresa_id) VALUES (?,?)",
      [req.params.id, empresa_id],
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error POST /periodos/:id/empresas:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

router.delete(
  "/periodos/:id/empresas/:empresaId",
  ...soloJefe,
  async (req, res) => {
    try {
      await db.execute(
        "DELETE FROM empresa_periodos WHERE periodo_id=? AND empresa_id=?",
        [req.params.id, req.params.empresaId],
      );
      return res.json({ ok: true });
    } catch (err) {
      console.error("Error DELETE /periodos/:id/empresas/:eid:", err);
      return res.status(500).json({ ok: false, mensaje: "Error interno." });
    }
  },
);

// ── GET /api/jefe/seguimiento ─────────────────────────────────────────────────
// Devuelve todos los residentes activos con sus reportes para la vista
// de Seguimiento del Departamento. Independiente del contexto del Asesor.
router.get("/seguimiento", ...soloJefe, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
         res.id                                        AS residenteId,
         CONCAT(u.nombre,' ',u.apellidos)              AS nombre,
         CONCAT(LEFT(u.nombre,1),LEFT(u.apellidos,1))  AS iniciales,
         e.nombre                                      AS empresa,
         p.titulo                                      AS proyecto,
         COALESCE(CONCAT(ua.nombre,' ',ua.apellidos),'Sin asignar') AS asesor,
         r.id                                          AS reporteId,
         r.tipo                                        AS fase,
         r.estado                                      AS status,
         r.calificacion,
         DATE_FORMAT(r.fecha_limite, '%Y-%m-%d')       AS fechaLimite,
         r.fecha_entrega                               AS fecha
       FROM residentes res
       JOIN usuarios u ON res.usuario_id = u.id
       LEFT JOIN empresas e ON res.empresa_id = e.id
       LEFT JOIN proyectos p ON p.residente_id = res.id
       LEFT JOIN asesores a ON res.asesor_id = a.id
       LEFT JOIN usuarios ua ON a.usuario_id = ua.id
       LEFT JOIN reportes r ON r.residente_id = res.id
       WHERE res.estado = 'activo'
       ORDER BY u.nombre, u.apellidos,
                FIELD(r.tipo,'preliminar','parcial1','parcial2','parcial3','final')`,
    );

    // Normalizar fase y status (misma lógica que asesor.js)
    const faseMap = {
      preliminar: "Preliminar",
      parcial1: "Parcial 1",
      parcial2: "Parcial 2",
      parcial3: "Parcial 3",
      final: "Final",
    };
    const statusMap = {
      Pendiente: "Pendiente",
      "En Revisión": "Pendiente",
      Aprobado: "Aceptado",
      Entregado: "Pendiente",
      Rechazado: "Por corregir",
      "Por corregir": "Por corregir",
      Aceptado: "Aceptado",
    };

    // Agrupar por residente
    const map = new Map();
    for (const row of rows) {
      const key = row.residenteId;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          nombre: row.nombre,
          iniciales: row.iniciales,
          empresa: row.empresa || "Sin empresa",
          proyecto: row.proyecto || "Sin proyecto",
          asesor: row.asesor,
          reportes: [],
        });
      }
      // Un residente con varios proyectos repite filas: cada reporte se agrega una vez.
      if (row.reporteId && !map.get(key).reportes.some((r) => r.id === row.reporteId)) {
        map.get(key).reportes.push({
          id: row.reporteId,
          clave: row.fase,
          estadoGuardado: row.status,
          calificacion: row.calificacion === null ? null : Number(row.calificacion),
          fechaLimite: row.fechaLimite,
          tipo: faseMap[row.fase] || row.fase,
          estado: statusMap[row.status] || row.status || "Pendiente",
          fecha: row.fecha
            ? new Date(row.fecha).toISOString().split("T")[0]
            : null,
        });
      }
    }

    return res.json({ ok: true, residentes: [...map.values()] });
  } catch (err) {
    console.error("Error en GET /jefe/seguimiento:", err);
    return res.status(500).json({ ok: false, mensaje: "Error interno." });
  }
});

module.exports = router;
