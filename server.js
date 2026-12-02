const express = require('express');
const { Pool } = require('pg');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function enviarCorreoConfirmacion(registro) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return false;
  }

  await transporter.sendMail({
    from: `"CRUD Cloud Render" <${process.env.EMAIL_USER}>`,
    to: process.env.EMAIL_USER,
    subject: `Nuevo registro creado: ${registro.nombre}`,
    text: `ID: ${registro.id}\nNombre: ${registro.nombre}\nDetalle: ${registro.detalle || 'N/A'}\nFecha: ${registro.creado_en}`,
    html: `
      <h3>Nuevo registro creado</h3>
      <p><strong>ID:</strong> ${registro.id}</p>
      <p><strong>Nombre:</strong> ${registro.nombre}</p>
      <p><strong>Detalle:</strong> ${registro.detalle || 'N/A'}</p>
      <p><strong>Fecha:</strong> ${registro.creado_en}</p>
    `
  });

  return true;
}

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS registros (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(120) NOT NULL,
      detalle VARCHAR(255),
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

app.get('/', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CRUD Cloud + PostgreSQL + Email</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 820px; margin: 30px auto; padding: 0 16px; background: #f5f7fa; color: #222; }
    .card { background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin-bottom: 20px; }
    input, button { padding: 9px 12px; margin: 4px 4px 4px 0; border-radius: 5px; border: 1px solid #ccc; }
    button { background: #1d4ed8; color: #fff; border: none; cursor: pointer; }
    button.secondary { background: #4b5563; }
    button.danger { background: #dc2626; }
    button.success { background: #15803d; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
    th { background: #f3f4f6; }
    #status { display: none; padding: 12px; border-radius: 6px; margin-bottom: 16px; font-weight: bold; }
    .ok { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .err { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Gestión de Registros (PostgreSQL + Email)</h2>
    <div id="status"></div>
    <form id="registroForm">
      <input type="hidden" id="registroId" />
      <input type="text" id="nombre" placeholder="Nombre del registro" required />
      <input type="text" id="detalle" placeholder="Detalle o correo de referencia" />
      <label style="margin-left: 8px;">
        <input type="checkbox" id="enviarCorreo" checked /> Enviar correo
      </label>
      <br />
      <button type="submit" id="btnGuardar">Guardar registro</button>
      <button type="button" class="secondary" id="btnCancelar" style="display:none;">Cancelar edición</button>
    </form>
  </div>

  <div class="card">
    <h3>Registros guardados</h3>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Nombre</th>
          <th>Detalle</th>
          <th>Fecha</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody id="tablaBody"></tbody>
    </table>
  </div>

  <script>
    const statusBox = document.getElementById('status');
    const form = document.getElementById('registroForm');
    const idInput = document.getElementById('registroId');
    const nombreInput = document.getElementById('nombre');
    const detalleInput = document.getElementById('detalle');
    const correoCheckbox = document.getElementById('enviarCorreo');
    const btnGuardar = document.getElementById('btnGuardar');
    const btnCancelar = document.getElementById('btnCancelar');
    const tablaBody = document.getElementById('tablaBody');

    function mostrarMensaje(texto, esError = false) {
      statusBox.textContent = texto;
      statusBox.className = esError ? 'err' : 'ok';
      statusBox.style.display = 'block';
    }

    async function cargarRegistros() {
      const res = await fetch('/api/registros');
      const data = await res.json();
      tablaBody.innerHTML = '';
      data.forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = \`
          <td>\${row.id}</td>
          <td>\${escapeHtml(row.nombre)}</td>
          <td>\${escapeHtml(row.detalle || '')}</td>
          <td>\${new Date(row.creado_en).toLocaleString()}</td>
          <td>
            <button class="success" onclick="iniciarEdicion(\${row.id}, '\${escapeJs(row.nombre)}', '\${escapeJs(row.detalle || '')}')">Editar</button>
            <button class="danger" onclick="eliminarRegistro(\${row.id})">Eliminar</button>
          </td>
        \`;
        tablaBody.appendChild(tr);
      });
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    function escapeJs(str) {
      return String(str).replace(/\\\\/g, '\\\\\\\\').replace(/'/g, "\\\\'");
    }

    window.iniciarEdicion = function(id, nombre, detalle) {
      idInput.value = id;
      nombreInput.value = nombre;
      detalleInput.value = detalle;
      btnGuardar.textContent = 'Actualizar';
      btnCancelar.style.display = 'inline-block';
    };

    btnCancelar.addEventListener('click', () => {
      idInput.value = '';
      nombreInput.value = '';
      detalleInput.value = '';
      btnGuardar.textContent = 'Guardar registro';
      btnCancelar.style.display = 'none';
    });

    window.eliminarRegistro = async function(id) {
      const res = await fetch('/api/registros/' + id, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        mostrarMensaje(data.message || 'Registro eliminado correctamente.');
        cargarRegistros();
      } else {
        mostrarMensaje(data.error || 'Error al eliminar.', true);
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = idInput.value;
      const payload = {
        nombre: nombreInput.value.trim(),
        detalle: detalleInput.value.trim(),
        enviarCorreo: correoCheckbox.checked
      };

      const url = id ? '/api/registros/' + id : '/api/registros';
      const method = id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        mostrarMensaje(data.message || 'Operación realizada con éxito.');
        btnCancelar.click();
        cargarRegistros();
      } else {
        mostrarMensaje(data.error || 'Error en la operación.', true);
      }
    });

    cargarRegistros();
  </script>
</body>
</html>`);
});

app.get('/api/registros', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM registros ORDER BY id DESC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error al consultar registros:', err);
    res.status(500).json({ error: 'Error al obtener los registros.' });
  }
});

app.post('/api/registros', async (req, res) => {
  const { nombre, detalle, enviarCorreo } = req.body;
  if (!nombre || !nombre.trim()) {
    return res.status(400).json({ error: 'El campo nombre es obligatorio.' });
  }

  try {
    const insertRes = await pool.query(
      'INSERT INTO registros (nombre, detalle) VALUES ($1, $2) RETURNING *',
      [nombre.trim(), detalle ? detalle.trim() : null]
    );
    const registro = insertRes.rows[0];

    let correoEnviado = false;
    if (enviarCorreo) {
      try {
        correoEnviado = await enviarCorreoConfirmacion(registro);
      } catch (mailErr) {
        console.error('Error enviando correo:', mailErr);
        return res.status(201).json({
          data: registro,
          message: 'Registro guardado en BD, pero falló el envío de correo (revisa EMAIL_USER y EMAIL_PASS).'
        });
      }
    }

    res.status(201).json({
      data: registro,
      message: correoEnviado
        ? 'Registro guardado y correo de confirmación enviado correctamente.'
        : 'Registro guardado correctamente en la base de datos.'
    });
  } catch (err) {
    console.error('Error al crear registro:', err);
    res.status(500).json({ error: 'Error al guardar el registro en PostgreSQL.' });
  }
});

app.put('/api/registros/:id', async (req, res) => {
  const { id } = req.params;
  const { nombre, detalle } = req.body;

  if (!nombre || !nombre.trim()) {
    return res.status(400).json({ error: 'El campo nombre es obligatorio.' });
  }

  try {
    const updateRes = await pool.query(
      'UPDATE registros SET nombre = $1, detalle = $2 WHERE id = $3 RETURNING *',
      [nombre.trim(), detalle ? detalle.trim() : null, id]
    );

    if (updateRes.rowCount === 0) {
      return res.status(404).json({ error: 'Registro no encontrado.' });
    }

    res.json({
      data: updateRes.rows[0],
      message: 'Registro actualizado correctamente.'
    });
  } catch (err) {
    console.error('Error al actualizar registro:', err);
    res.status(500).json({ error: 'Error al actualizar el registro.' });
  }
});

app.delete('/api/registros/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const deleteRes = await pool.query('DELETE FROM registros WHERE id = $1 RETURNING *', [id]);
    if (deleteRes.rowCount === 0) {
      return res.status(404).json({ error: 'Registro no encontrado.' });
    }

    res.json({
      data: deleteRes.rows[0],
      message: 'Registro eliminado correctamente.'
    });
  } catch (err) {
    console.error('Error al eliminar registro:', err);
    res.status(500).json({ error: 'Error al eliminar el registro.' });
  }
});

async function start() {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en puerto ${PORT}`);
    });
  } catch (err) {
    console.error('Error inicializando DB:', err);
    process.exit(1);
  }
}

start();
