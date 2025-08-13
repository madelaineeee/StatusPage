console.log("index.js loaded");

const maxDays = 7;
let isShuffling = false;
let statusData = null; // cache de datos de estado

// procesar y normalizar los datos que vienen del servidor
function processStatusData(data) {
  if (!data || !Array.isArray(data)) return {};
  
  // agrupo los datos por servicio
  const groupedData = {};
  data.forEach(entry => {
    if (!groupedData[entry.service_key]) {
      groupedData[entry.service_key] = [];
    }
    groupedData[entry.service_key].push(entry);
  });
  
  // proceso cada servicio
  const processedData = {};
  for (const [key, entries] of Object.entries(groupedData)) {
    // ordeno por fecha (más reciente primero)
    entries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    // tomo el estado más reciente
    const latestEntry = entries[0];
    const status = latestEntry ? latestEntry.result : 'unknown';
    
    // calculo el porcentaje de uptime
    const successCount = entries.filter(e => e.result === 'success').length;
    const uptimePercentage = entries.length > 0 
      ? ((successCount / entries.length) * 100).toFixed(2) + '%' 
      : '--%';
    
    processedData[key] = {
      status,
      uptime: uptimePercentage,
      entries: entries.slice(0, maxDays) // solo guardo los últimos 7 días
    };
  }
  
  return processedData;
}

// actualizo la interfaz con los nuevos datos
function updateUI(processedData) {
  const reportsContainer = document.getElementById('reports');
  if (!reportsContainer) return;
  
  // limpio los reportes existentes
  reportsContainer.innerHTML = '';
  
  // mezclo los servicios para que no siempre aparezcan en el mismo orden
  const shuffledEntries = Object.entries(processedData);
  for (let i = shuffledEntries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledEntries[i], shuffledEntries[j]] = [shuffledEntries[j], shuffledEntries[i]];
  }
  
  // creo contenedores para cada servicio
  for (const [key, data] of shuffledEntries) {
    const container = createServiceContainer(key, data);
    reportsContainer.appendChild(container);
  }
  
  // actualizo el header con el estado general
  updateHeaderStatus(processedData);
}

// creo el contenedor para cada servicio
function createServiceContainer(key, data) {
  const container = document.createElement('div');
  container.className = 'statusContainer';
  
  // header del servicio
  const header = document.createElement('div');
  header.className = 'statusHeader';
  const title = document.createElement('h6');
  title.className = 'statusTitle';
  title.textContent = key;
  header.appendChild(title);
  
  // sección de estado
  const statusSection = document.createElement('div');
  statusSection.className = 'statusSubtitle';
  
  const statusIndicator = document.createElement('div');
  statusIndicator.className = `${getStatusClass(data.status)} statusHeadline`;
  statusIndicator.textContent = getStatusText(data.status);
  
  const uptimeIndicator = document.createElement('div');
  uptimeIndicator.className = 'statusUptime';
  uptimeIndicator.textContent = `Últimos 7 días: ${data.uptime}`;
  
  statusSection.appendChild(statusIndicator);
  statusSection.appendChild(uptimeIndicator);
  
  // contenedor del stream de estados
  const streamContainer = document.createElement('div');
  streamContainer.className = 'statusStreamContainer';
  
  // agrego cuadrados de estado para cada día
  for (let i = 0; i < maxDays; i++) {
    const entry = data.entries[i];
    const square = createStatusSquare(key, entry);
    streamContainer.appendChild(square);
  }
  
  // armo el contenedor completo
  container.appendChild(header);
  container.appendChild(statusSection);
  container.appendChild(streamContainer);
  
  // prioridad para ordenar (los que fallan van primero)
  container.dataset.priority = data.status === 'success' ? 1 : 0;
  
  return container;
}

// creo cada cuadrado de estado individual
function createStatusSquare(key, entry) {
  const square = document.createElement('div');
  square.className = 'statusSquare';
  
  if (!entry) {
    square.classList.add('nodata');
  } else {
    // agrego la clase según el resultado
    if (entry.result === 'success') {
      square.classList.add('success');
    } else if (entry.result === 'failed') {
      square.classList.add('failure');
    } else if (entry.result === 'partial') {
      square.classList.add('partial');
    } else {
      // por defecto nodata para estados desconocidos
      square.classList.add('nodata');
    }
  }
  
  // tooltip al pasar el mouse
  square.addEventListener('mouseover', () => showTooltip(square, key, entry));
  square.addEventListener('mouseout', hideTooltip);
  
  return square;
}

// muestro el tooltip con info del estado
function showTooltip(element, key, entry) {
  const tooltip = document.getElementById('tooltip');
  if (!tooltip) return;
  
  const dateTime = entry ? new Date(entry.created_at).toLocaleString() : 'Sin datos';
  const status = entry ? entry.result : 'unknown';
  
  document.getElementById('tooltipDateTime').textContent = dateTime;
  
  // texto y clase del estado
  const statusElement = document.getElementById('tooltipStatus');
  statusElement.textContent = getStatusText(status);
  statusElement.className = getStatusClass(status);
  
  // descripción
  document.getElementById('tooltipDescription').textContent = getStatusDescription(status);
  
  // posiciono el tooltip
  const rect = element.getBoundingClientRect();
  tooltip.style.top = `${rect.bottom + 10}px`;
  tooltip.style.left = `${rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2)}px`;
  tooltip.style.opacity = '1';
}

// texto del estado
function getStatusText(status) {
  switch(status) {
    case 'success': return 'OPERATIVO';
    case 'failed': return 'PROBLEMA';
    case 'partial': return 'CAÍDA PARCIAL';
    default: return 'SIN DATOS';
  }
}

// clase CSS del estado
function getStatusClass(status) {
  switch(status) {
    case 'success': return 'success';
    case 'failed': return 'failure';
    case 'partial': return 'partial';
    default: return 'nodata';
  }
}

// descripción del estado
function getStatusDescription(status) {
  switch(status) {
    case 'success': return 'El servicio está funcionando normalmente';
    case 'failed': return 'El servicio está experimentando problemas';
    case 'partial': return 'El servicio tiene caídas parciales';
    default: return 'No hay datos disponibles para este período';
  }
}

// oculto el tooltip
function hideTooltip() {
  const tooltip = document.getElementById('tooltip');
  if (tooltip) {
    tooltip.style.opacity = '0';
  }
}

// actualizo el estado general en el header
function updateHeaderStatus(processedData) {
  const headerElement = document.querySelector('.headline span');
  if (!headerElement) return;
  
  // cuento cuántos servicios están fallando
  const failingServices = Object.entries(processedData)
    .filter(([_, data]) => data.status !== 'success')
    .map(([key]) => key);
  
  if (failingServices.length === 0) {
    // todo está bien
    headerElement.style.backgroundColor = '#27ae60';
    headerElement.style.color = 'white';
    headerElement.textContent = 'TODOS LOS SISTEMAS OPERATIVOS';
  } else {
    // hay problemas
    headerElement.style.backgroundColor = '#e74c3c';
    headerElement.style.color = 'white';
    headerElement.innerHTML = `
      ALERTA: ${failingServices.length} SERVICIO${failingServices.length > 1 ? 'S' : ''} CAÍDO${failingServices.length > 1 ? 'S' : ''}
      <div style="font-size: 18px; margin-top: 5px;">
        ${failingServices.join(', ')}
      </div>
    `;
  }
}

// inicializo la página
async function initializePage() {
  try {
    // traigo los datos iniciales
    const response = await fetch('/status');
    if (!response.ok) throw new Error('No se pudieron obtener los datos');
    
    const data = await response.json();
    statusData = data;
    
    // proceso y muestro los datos
    const processedData = processStatusData(data);
    updateUI(processedData);
    
    // inicializo la conexión del socket
    initializeSocketConnection();
  } catch (error) {
    console.error('Error inicializando la página:', error);
    showError('No se pudieron cargar los datos. Refresca la página.');
  }
}

// muestro mensaje de error
function showError(message) {
  const headerElement = document.querySelector('.headline span');
  if (headerElement) {
    headerElement.style.backgroundColor = '#e74c3c';
    headerElement.style.color = 'white';
    headerElement.textContent = message;
  }
}

// inicializo la conexión del socket para actualizaciones en tiempo real
function initializeSocketConnection() {
  const socket = io();
  
  socket.on('connect', () => {
    console.log('Conectado al servidor');
    updateConnectionStatus(true);
  });
  
  socket.on('disconnect', () => {
    console.log('Desconectado del servidor');
    updateConnectionStatus(false);
  });
  
  socket.on('statusUpdate', (data) => {
    console.log('Recibida actualización de estado');
    statusData = data;
    const processedData = processStatusData(data);
    updateUI(processedData);
  });
  
  // pido datos iniciales
  socket.emit('requestUpdate');
}

// actualizo el indicador de conexión
function updateConnectionStatus(connected) {
  const connectionStatus = document.querySelector('.connectionStatus');
  if (!connectionStatus) return;
  
  if (connected) {
    // conectado - oculto el indicador
    connectionStatus.textContent = '';
    connectionStatus.style.backgroundColor = 'transparent';
    connectionStatus.style.display = 'none';
    connectionStatus.style.fontSize = '';
  } else {
    // desconectado - muestro alerta
    connectionStatus.style.backgroundColor = '#e74c3c';
    connectionStatus.textContent = 'Desconectado';
    connectionStatus.style.display = 'block';
    connectionStatus.style.fontSize = '20px';
  }
}

// inicializo cuando se carga el DOM
document.addEventListener('DOMContentLoaded', initializePage);