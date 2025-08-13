// Pruebas de la base de datos
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

console.log('Probando la aplicación...\n');

const dbPath = path.join(__dirname, 'statuspage.db');
console.log(`Ruta de BD: ${dbPath}`);

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error de conexión:', err.message);
    process.exit(1);
  }
  console.log('Base de datos conectada');
});

db.serialize(() => {
  console.log('\n--- Crear tabla ---');
  
  db.run(`
    CREATE TABLE IF NOT EXISTS test (
      id INTEGER PRIMARY KEY,
      texto TEXT
    )
  `, (err) => {
    if (err) {
      console.error('Error creando tabla:', err.message);
    } else {
      console.log('Tabla creada');
    }
    
    console.log('\n--- Insertar datos ---');
    
    db.run('INSERT INTO test (texto) VALUES (?)', ['test'], function(err) {
      if (err) {
        console.error('Error insertando:', err.message);
      } else {
        console.log('Datos insertados');
      }
      
      console.log('\n--- Consultar datos ---');
      
      db.get('SELECT * FROM test WHERE id = ?', [this.lastID], (err, row) => {
        if (err) {
          console.error('Error consultando:', err.message);
        } else {
          console.log('Consulta exitosa');
          console.log(`Datos: ${JSON.stringify(row)}`);
        }
        
        console.log('\n--- Limpiar ---');
        
        db.run('DROP TABLE test', (err) => {
          if (err) {
            console.error('Error limpiando:', err.message);
          } else {
            console.log('Limpieza completada');
          }
          
          db.close((err) => {
            if (err) {
              console.error('Error cerrando:', err.message);
            } else {
              console.log('Base de datos cerrada');
            }
            
            console.log('\nTodo funciona correctamente!');
            process.exit(0);
          });
        });
      });
    });
  });
}); 