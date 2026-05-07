// Imports necesarios
const express = require('express');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const sqlite3 = require('sqlite3').verbose();
const http = require('http');
const { Server } = require('socket.io');
const axios = require('axios');
const config = require('./config');

const app = express();
const PORT = process.env.PORT || 3030;

// Servidor HTTP para WebSocket
const server = http.createServer(app);
const io = new Server(server);

// Base de datos local
const db = new sqlite3.Database(config.database.path);

db.serialize(() => {
  console.log('Base de datos iniciada...');
  
  // Tabla para guardar resultados de health checks
  db.run(`
    CREATE TABLE IF NOT EXISTS service_status (
      id INTEGER PRIMARY KEY,
      service_key TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      result TEXT
    )
  `);
  
  // Índice para consultas más rápidas
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_created_at 
    ON service_status(created_at)
  `);
  
  console.log('Tablas creadas');
});

app.use(express.static(path.join(__dirname, 'public')));

// Cache para evitar consultas repetidas a la BD
const CACHE_DURATION = config.cache.duration;
let statusCache = {
  data: null,
  timestamp: 0
};

// WebSocket para actualizaciones en tiempo real
io.on('connection', (socket) => {
  console.log('Cliente conectado');
  
  socket.on('requestUpdate', () => {
    sendStatusData(socket);
  });
  
  socket.on('disconnect', () => {
    console.log('Cliente desconectado');
  });
});

// Enviar datos a un cliente específico
async function sendStatusData(socket) {
  try {
    const results = await getAllStatusData();
    socket.emit('statusUpdate', results);
  } catch (error) {
    console.error('Error enviando datos:', error);
  }
}

// Enviar datos a todos los clientes
async function broadcastStatusData() {
  try {
    const results = await getAllStatusData();
    io.emit('statusUpdate', results);
  } catch (error) {
    console.error('Error enviando datos:', error);
  }
}

// Obtener datos de estado (con cache)
async function getAllStatusData() {
  const now = Date.now();
  if (statusCache.data && (now - statusCache.timestamp) < CACHE_DURATION) {
    return statusCache.data;
  }

  return new Promise((resolve, reject) => {
    const query = `
      SELECT service_key, created_at, result 
      FROM service_status 
      WHERE created_at >= datetime('now', '-${config.database.retentionDays} days')
      ORDER BY created_at DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) {
        console.error('Error obteniendo datos:', err);
        reject(err);
        return;
      }
      
      statusCache = {
        data: rows,
        timestamp: now
      };
      
      resolve(rows);
    });
  });
}

// Health check cada minuto (configurable en config.js)
cron.schedule(config.healthCheck.interval, async () => {
  try {
    // Leer configuración de servicios
    const urlsConfig = path.join(__dirname, 'urls.cfg');
    const configContent = fs.readFileSync(urlsConfig, 'utf8');
    const lines = configContent.trim().split('\n');
    
    const configs = lines
      .map(line => {
        const index = line.indexOf('=');
        if (index === -1) return null;
        return {
          key: line.substring(0, index),
          url: line.substring(index + 1)
        };
      })
      .filter(config => config !== null);

    // Verificar cada servicio
    const healthChecks = configs.map(async ({ key, url }) => {
      let result = "failed";
      
      // Intentar hasta maxRetries veces
      for (let i = 0; i < config.healthCheck.maxRetries; i++) {
        try {
          const response = await axios.get(url, { 
            validateStatus: false,
            timeout: config.healthCheck.timeout
          });
          
          if (config.healthCheck.successStatusCodes.includes(response.status)) {
            result = "success";
            break;
          }
        } catch (error) {
          console.error(`Error verificando ${url}: ${error.message}`);
        }
        
        if (i < config.healthCheck.maxRetries - 1) {
          await new Promise(resolve => setTimeout(resolve, config.healthCheck.retryDelay));
        }
      }
      
      const now = new Date();
      const dateTime = now.toISOString().replace('T', ' ').substring(0, 16);
      
      console.log(`${key},${dateTime},${result}`);
      
      return { key, dateTime, result };
    });

    const results = await Promise.all(healthChecks);
    
    // Guardar en BD
    const insertQuery = `INSERT INTO service_status (service_key, created_at, result) VALUES (?, ?, ?)`;
    
    for (const { key, dateTime, result } of results) {
      db.run(insertQuery, [key, dateTime, result], (err) => {
        if (err) {
          console.error(`Error insertando ${key}:`, err);
        }
      });
    }
    
    broadcastStatusData();
    
  } catch (error) {
    console.error(`Error en verificación: ${error}`);
  }
});

// Rutas API
app.get('/status', async (req, res) => {
  try {
    const results = await getAllStatusData();
    res.json(results);
  } catch (error) {
    console.error('Error en /status:', error);
    res.status(500).send('Error consultando base de datos');
  }
});

app.get('/urls', (req, res) => {
  const urlsPath = path.join(__dirname, 'urls.cfg');
  if (fs.existsSync(urlsPath)) {
    const urls = fs.readFileSync(urlsPath, 'utf8');
    res.send(urls);
  } else {
    res.status(404).send('urls.cfg no encontrado');
  }
});

// Iniciar servidor
server.listen(port, () => {
  console.log(`Servidor ejecutándose en http://localhost:${port}`);
});
