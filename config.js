// Configuración de la aplicación
module.exports = {
  port: 3030,
  
  healthCheck: {
    // Frecuencia de verificación (formato cron para consultar cada minuto en este caso)
    interval: '* * * * *',
    timeout: 5000,        // timeout en ms
    maxRetries: 4,        // intentos antes de fallar
    retryDelay: 5000,     // espera entre intentos
    successStatusCodes: [200, 202, 301, 302, 307]
  },
  
  database: {
    path: './statuspage.db',
    retentionDays: 8      // días que se mantienen los datos
  },
  
  cache: {
    duration: 60000        // duración del cache en ms
  }
}; 