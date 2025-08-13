# Status Page para monitorear servicios y mostrar actualizaciones en tiempo real de las paginas o endpoints consultados.

## Características
- Monitoreo de servicios cada minuto
- Actualizaciones en tiempo real con WebSocket
- Base de datos local SQLite
- Configuración simple de servicios

## Instalación
```bash
npm install
```

## Uso
```bash
npm start
```

La aplicación se ejecuta en `http://localhost:3030`

## Configuración
Editar `urls.cfg` para agregar los servicios que desee consultar siguiendo la estructura clave/valor:

```
Clave=valor
GitHub=https://api.github.com
Google=https://www.google.com
```

## Estructura
- `server.js` - Servidor principal
- `public/` - Archivos estáticos
- `urls.cfg` - Configuración de servicios
- `config.js` - Configuración de la aplicación 