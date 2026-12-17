'use strict';

// =============================================================================
// Datos base del caso de estudio
// =============================================================================

// [id, descripción, predecesoras, normal, optimista (a), pesimista (b), mínimo, costo normal, costo acelerado]
const BASE_ACTIVITIES = [
    ['A', 'Diagnóstico', '', 3, 2, 5, 2, 3000, 3500],
    ['B', 'Diseño tecnológico', 'A', 5, 4, 7, 4, 6000, 6800],
    ['C', 'Compra de equipos', 'A', 8, 7, 10, 6, 42000, 46000],
    ['D', 'Adecuación de infraestructura', 'B', 5, 4, 7, 3, 12000, 13800],
    ['E', 'Cableado y conectividad', 'D', 6, 5, 8, 4, 15000, 16400],
    ['F', 'Instalación de equipos', 'C,E', 4, 3, 6, 3, 9000, 9600],
    ['G', 'Configuración de red', 'F', 3, 2, 5, 2, 5000, 5600],
    ['H', 'Sistema de inventarios', 'F', 4, 3, 6, 3, 10000, 10900],
    ['I', 'Integración de datos', 'G,H', 4, 3, 6, 3, 8000, 8700],
    ['J', 'Capacitación', 'H', 3, 2, 5, 2, 4000, 4400],
    ['K', 'Pruebas y aceptación', 'I,J', 3, 2, 5, 2, 5000, 5600],
    ['L', 'Puesta en marcha', 'K', 2, 1, 4, 1, 3000, 3500]
];

// [origen, destino, costo anual (Bs/año)]
const BASE_EDGES = [
    ['D', 'E', 3500],
    ['B', 'C', 4500],
    ['F', 'G', 4500],
    ['E', 'G', 12000],
    ['D', 'F', 13000],
    ['C', 'E', 13500],
    ['B', 'D', 14500],
    ['C', 'G', 20500]
];

// =============================================================================
// Configuración de módulos / pestañas
// =============================================================================

const MODES = {
    CPM: 0,
    PERT: 1,
    CRASHING: 2,
    MST: 3,
    TRANSPORT: 4,
    ASSIGNMENT: 5
};

const TAB_ORDER = [
    MODES.TRANSPORT,
    MODES.ASSIGNMENT,
    MODES.CPM,
    MODES.PERT,
    MODES.CRASHING,
    MODES.MST
];

const TAB_NAMES = [
    'CPM',
    'PERT',
    'Compresión de costos',
    'Árbol de expansión mínima',
    'Transporte — Vogel y MODI',
    'Asignación — Método húngaro'
];

const TAB_HEADERS = [
    ['Actividad', 'Descripción', 'Predecesoras', 'Duración'],
    ['Actividad', 'Descripción', 'Predecesoras', 'Optimista (a)', 'Probable (m)', 'Pesimista (b)'],
    ['Actividad', 'Descripción', 'Predecesoras', 'Normal', 'Mínimo', 'Costo normal (Bs)', 'Costo acelerado (Bs)'],
    ['Origen', 'Destino', 'Costo (Bs/año)'],
    [],
    []
];

const TAB_DESCRIPTIONS = [
    'Calcula tiempos tempranos y tardíos, holguras y duración determinista.',
    'Calcula tiempos esperados con (a + 4m + b)/6 y analiza la ruta crítica.',
    'Busca la combinación de reducciones enteras que cumple el plazo al menor costo directo adicional.',
    'Selecciona enlaces por Kruskal, evitando ciclos. Introduce cada enlace bidireccional una sola vez.',
    'Determina el plan óptimo de distribución con aproximación inicial de Vogel y comprobación/mejora mediante MODI.',
    'Encuentra la asignación óptima uno a uno mediante el método húngaro clásico o por etiquetas duales y caminos alternantes.'
];

const NAV_ITEMS = [
    { view: 'home', label: 'Inicio', icon: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
    { mode: MODES.TRANSPORT, label: 'Transporte', icon: '<path d="M4 6h5v5H4zM15 6h5v5h-5zM9 8.5h6M4 15h5v5H4zM15 15h5v5h-5zM9 17.5h6M6.5 11v4m11-4v4"/>' },
    { mode: MODES.ASSIGNMENT, label: 'Asignación', icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1.5 1.5L8 4.5M4 12l1.5 1.5L8 10.5M4 18l1.5 1.5L8 16.5"/>' },
    { mode: MODES.CPM, label: 'CPM', icon: '<circle cx="5" cy="12" r="2.5"/><circle cx="12" cy="6" r="2.5"/><circle cx="19" cy="12" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="m7 10.5 3-3m4 0 3 3m0 3-3 3m-4 0-3-3"/>' },
    { mode: MODES.PERT, label: 'PERT', icon: '<path d="M4 18V6m0 12h16M7 15l4-5 3 2 5-7m-3 0h3v3"/>' },
    { mode: MODES.CRASHING, label: 'Compresión de costos', icon: '<path d="M4 19h16M6 16l4-5 3 2 5-7m-4 0h4v4"/>' },
    { mode: MODES.MST, label: 'Árbol de expansión mínima', icon: '<circle cx="5" cy="6" r="2.2"/><circle cx="19" cy="6" r="2.2"/><circle cx="12" cy="18" r="2.2"/><path d="m7 7 3.5 8M17 7l-3.5 8M7.5 6h9"/>' },
    { view: 'about', label: 'Acerca de la plataforma', icon: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>' }
];

const BASE_TRANSPORT = {
    objective: 'min',
    qtyUnit: 'cajas',
    costUnit: 'Bs',
    qtyContext: 'por semana',
    costContext: 'por caja',
    fictitiousPenalty: 0,
    requireFullRealDemand: false,
    origins: [
        { name: 'Santa Cruz', supply: 1050 },
        { name: 'Cochabamba', supply: 900 },
        { name: 'La Paz', supply: 650 }
    ],
    destinations: [
        { name: 'LP-01', demand: 400 },
        { name: 'LP-02', demand: 450 },
        { name: 'CB-01', demand: 350 },
        { name: 'CB-02', demand: 400 },
        { name: 'SC-01', demand: 500 },
        { name: 'SC-02', demand: 500 }
    ],
    costs: [
        [21, 23, 13, 15, 5, 6],
        [12, 14, 5, 6, 14, 16],
        [5, 6, 12, 14, 22, 24]
    ]
};

const BASE_ASSIGNMENT = {
    objective: 'min',
    variant: 'classic',
    unit: 'horas',
    fictitiousPenalty: 0,
    requireAllRealTasks: false,
    resources: [
        'T1 Soporte TI',
        'T2 Redes',
        'T3 Auditoría',
        'T4 Inventarios',
        'T5 Logística',
        'T6 Sistemas POS'
    ],
    tasks: ['LP-01', 'LP-02', 'CB-01', 'CB-02', 'SC-01', 'SC-02'],
    matrix: [
        [8, 13, 12, 15, 10, 14],
        [12, 7, 14, 11, 15, 9],
        [15, 11, 7, 10, 13, 14],
        [14, 12, 9, 7, 12, 11],
        [13, 14, 12, 10, 6, 8],
        [11, 14, 13, 12, 8, 7]
    ]
};

const EPS = 1e-7;
const MAX_CRASH_COMBINATIONS = 500000;

let currentMode = MODES.TRANSPORT;
let transportState = null;
let assignmentState = null;
const newExerciseModes = new Set();
const tableDrafts = new Map();

// =============================================================================
// Utilidades DOM y formato
// =============================================================================

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };
    return String(value).replace(/[&<>"']/g, (char) => map[char]);
}

function formatNumber(value) {
    const num = Number(value);
    const normalized = Math.abs(num) < EPS || Object.is(num, -0) ? 0 : num;
    const formatted = normalized.toLocaleString('es-BO', { maximumFractionDigits: 4 });
    return formatted === '-0' ? '0' : formatted;
}

function parseNonNegativeNumber(raw) {
    if (raw === '' || !Number.isFinite(Number(raw)) || Number(raw) < 0) {
        throw new Error('Ingrese valores numéricos no negativos en todas las celdas requeridas.');
    }
    return Number(raw);
}

function renderTable(headers, rows) {
    const headHtml = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('');
    const bodyHtml = rows
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
        .join('');

    return `<div class="scroll"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`;
}

function renderMetrics(items) {
    const cards = items
        .map(([label, value]) => `<div class="metric">${escapeHtml(label)}<strong>${escapeHtml(value)}</strong></div>`)
        .join('');

    return `<div class="metrics">${cards}</div>`;
}

function renderNavigation(activeView, activeMode = currentMode) {
    $('tabs').innerHTML = NAV_ITEMS
        .map((item) => {
            const isActive = item.mode !== undefined
                ? activeView === 'workspace' && activeMode === item.mode
                : activeView === item.view;
            const action = item.mode !== undefined
                ? `data-tab="${item.mode}"`
                : `data-view="${item.view}"`;
            return `<button type="button" class="nav-link${isActive ? ' active' : ''}" aria-label="${item.label}" title="${item.label}" ${action} ${isActive ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${item.icon}</svg><span>${item.label}</span></button>`;
        })
        .join('');
}

function showPlatformView(view) {
    const isPresentation = view === 'presentation';
    $('landing-screen').hidden = !isPresentation;
    $('app-shell').hidden = isPresentation;
    if (isPresentation) {
        return;
    }

    $('home-screen').hidden = view !== 'home';
    $('workspace-screen').hidden = view !== 'workspace';
    $('about-screen').hidden = view !== 'about';
    const breadcrumb = view === 'workspace'
        ? TAB_NAMES[currentMode]
        : view === 'about' ? 'Acerca de la plataforma' : 'Inicio';
    $('view-breadcrumb').textContent = breadcrumb;
    renderNavigation(view);
}

// =============================================================================
// Interfaz de pestañas y tabla de entrada
// =============================================================================

function getInitialRows(mode) {
    if (mode === MODES.MST) {
        return BASE_EDGES;
    }

    return BASE_ACTIVITIES.map((row) => {
        if (mode === MODES.CPM) {
            return row.slice(0, 4);
        }
        if (mode === MODES.PERT) {
            // Orden de columnas PERT: Optimista (a), Probable (m), Pesimista (b)
            return [...row.slice(0, 3), row[4], row[3], row[5]];
        }
        return [...row.slice(0, 4), ...row.slice(6, 9)];
    });
}

function cloneTransportBase() {
    return {
        isNewExercise: false,
        objective: BASE_TRANSPORT.objective,
        qtyUnit: BASE_TRANSPORT.qtyUnit,
        costUnit: BASE_TRANSPORT.costUnit,
        qtyContext: BASE_TRANSPORT.qtyContext,
        costContext: BASE_TRANSPORT.costContext,
        fictitiousPenalty: BASE_TRANSPORT.fictitiousPenalty,
        requireFullRealDemand: BASE_TRANSPORT.requireFullRealDemand,
        origins: BASE_TRANSPORT.origins.map((o) => ({ ...o })),
        destinations: BASE_TRANSPORT.destinations.map((d) => ({ ...d })),
        costs: BASE_TRANSPORT.costs.map((row) => [...row])
    };
}

function createEmptyTransportState() {
    return {
        isNewExercise: true,
        objective: '',
        qtyUnit: '',
        costUnit: '',
        qtyContext: '',
        costContext: '',
        fictitiousPenalty: '',
        requireFullRealDemand: false,
        origins: Array.from({ length: 3 }, () => ({ name: '', supply: '' })),
        destinations: Array.from({ length: 3 }, () => ({ name: '', demand: '' })),
        costs: Array.from({ length: 3 }, () => new Array(3).fill(''))
    };
}

function cloneAssignmentBase() {
    return {
        isNewExercise: false,
        objective: BASE_ASSIGNMENT.objective,
        variant: BASE_ASSIGNMENT.variant,
        unit: BASE_ASSIGNMENT.unit,
        fictitiousPenalty: BASE_ASSIGNMENT.fictitiousPenalty,
        requireAllRealTasks: BASE_ASSIGNMENT.requireAllRealTasks,
        resources: [...BASE_ASSIGNMENT.resources],
        tasks: [...BASE_ASSIGNMENT.tasks],
        matrix: BASE_ASSIGNMENT.matrix.map((row) =>
            row.map((val) => ({ value: val, forbidden: false }))
        )
    };
}

function createEmptyAssignmentState() {
    return {
        isNewExercise: true,
        objective: '',
        variant: '',
        unit: '',
        fictitiousPenalty: '',
        requireAllRealTasks: false,
        resources: new Array(3).fill(''),
        tasks: new Array(3).fill(''),
        matrix: Array.from({ length: 3 }, () =>
            Array.from({ length: 3 }, () => ({ value: '', forbidden: false }))
        )
    };
}

function renderTransportEditor() {
    const st = transportState;
    const destHeaders = st.destinations
        .map((dest, j) => `
            <th>
                <div class="matrix-col-head">
                    <input type="text" data-t-dest-name="${j}" aria-label="Nombre destino ${j + 1}" value="${escapeHtml(dest.name)}">
                    <button type="button" class="del col-del" data-t-del-col="${j}" aria-label="Eliminar destino ${escapeHtml(dest.name)}">×</button>
                </div>
            </th>
        `)
        .join('');

    const bodyRows = st.origins
        .map((orig, i) => {
            const costCells = st.destinations
                .map((dest, j) => `
                    <td>
                        <input type="number" step="any" data-t-cost="${i},${j}" aria-label="Valor (${escapeHtml(orig.name)}, ${escapeHtml(dest.name)})" value="${escapeHtml(st.costs[i][j] ?? '')}">
                    </td>
                `)
                .join('');

            return `
                <tr>
                    <td>
                        <input type="text" class="matrix-row-name" data-t-orig-name="${i}" aria-label="Nombre origen ${i + 1}" value="${escapeHtml(orig.name)}">
                    </td>
                    ${costCells}
                    <td>
                        <input type="number" min="0" step="any" data-t-supply="${i}" aria-label="Oferta ${escapeHtml(orig.name)}" value="${escapeHtml(orig.supply ?? '')}">
                    </td>
                    <td>
                        <button type="button" class="del" data-t-del-row="${i}" aria-label="Eliminar origen ${escapeHtml(orig.name)}">×</button>
                    </td>
                </tr>
            `;
        })
        .join('');

    const demandCells = st.destinations
        .map((dest, j) => `
            <td>
                <input type="number" min="0" step="any" data-t-demand="${j}" aria-label="Demanda ${escapeHtml(dest.name)}" value="${escapeHtml(dest.demand ?? '')}">
            </td>
        `)
        .join('');

    $('inputs').innerHTML = `
        <div class="config-grid">
            <label class="config-field">
                Objetivo
                <select id="t-objective">
                    <option value="" ${st.objective === '' ? 'selected' : ''}>Seleccione...</option>
                    <option value="min" ${st.objective === 'min' ? 'selected' : ''}>Minimización de costos</option>
                    <option value="max" ${st.objective === 'max' ? 'selected' : ''}>Maximización de beneficios</option>
                </select>
            </label>
            <label class="config-field">
                Unidad de transporte
                <input id="t-qty-unit" type="text" value="${escapeHtml(st.qtyUnit)}" placeholder="Ej. cajas">
            </label>
            <label class="config-field">
                Unidad monetaria / valor
                <input id="t-cost-unit" type="text" value="${escapeHtml(st.costUnit)}" placeholder="Ej. Bs">
            </label>
            <label class="config-field">
                Penalización ficticia (por defecto 0)
                <input id="t-penalty" type="number" min="0" step="any" value="${escapeHtml(st.fictitiousPenalty)}">
            </label>
            <label class="config-check">
                <input id="t-require-demand" type="checkbox" ${st.requireFullRealDemand ? 'checked' : ''}>
                Exigir satisfacer toda la demanda real (marcar infactible si la oferta es insuficiente)
            </label>
        </div>
        <div class="matrix-toolbar">
            <button type="button" class="secondary" data-t-add-row="true">+ Añadir origen</button>
            <button type="button" class="secondary" data-t-add-col="true">+ Añadir destino</button>
        </div>
        <div class="scroll">
            <table class="matrix-table">
                <thead>
                    <tr>
                        <th>Origen \\ Destino</th>
                        ${destHeaders}
                        <th>Oferta</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    ${bodyRows}
                    <tr>
                        <th>Demanda</th>
                        ${demandCells}
                        <td></td>
                        <td></td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p class="muted">Ingrese costos o beneficios unitarios por ruta, la oferta de cada origen y la demanda de cada destino. Los datos ficticios se calculan automáticamente si el problema no está balanceado.</p>
    `;
}

function syncTransportStateFromDom() {
    if (!transportState) {
        return;
    }
    const objEl = $('t-objective');
    if (!objEl) {
        return;
    }
    transportState.objective = transportState.isNewExercise
        ? objEl.value
        : (objEl.value === 'max' ? 'max' : 'min');
    transportState.qtyUnit = transportState.isNewExercise
        ? ($('t-qty-unit')?.value ?? '').trim()
        : (($('t-qty-unit')?.value ?? '').trim() || 'unidades');
    transportState.costUnit = transportState.isNewExercise
        ? ($('t-cost-unit')?.value ?? '').trim()
        : (($('t-cost-unit')?.value ?? '').trim() || 'Bs');
    transportState.fictitiousPenalty = transportState.isNewExercise
        ? ($('t-penalty')?.value ?? '').trim()
        : ($('t-penalty')?.value ?? '0');
    transportState.requireFullRealDemand = Boolean($('t-require-demand')?.checked);

    transportState.origins.forEach((orig, i) => {
        const nameEl = document.querySelector(`[data-t-orig-name="${i}"]`);
        const supEl = document.querySelector(`[data-t-supply="${i}"]`);
        if (nameEl) orig.name = nameEl.value.trim();
        if (supEl) orig.supply = supEl.value.trim();
    });

    transportState.destinations.forEach((dest, j) => {
        const nameEl = document.querySelector(`[data-t-dest-name="${j}"]`);
        const demEl = document.querySelector(`[data-t-demand="${j}"]`);
        if (nameEl) dest.name = nameEl.value.trim();
        if (demEl) dest.demand = demEl.value.trim();
    });

    transportState.costs.forEach((row, i) => {
        row.forEach((_, j) => {
            const cellEl = document.querySelector(`[data-t-cost="${i},${j}"]`);
            if (cellEl) row[j] = cellEl.value.trim();
        });
    });
}

function renderAssignmentEditor() {
    const st = assignmentState;
    const taskHeaders = st.tasks
        .map((task, j) => `
            <th>
                <div class="matrix-col-head">
                    <input type="text" data-a-task-name="${j}" aria-label="Nombre tarea ${j + 1}" value="${escapeHtml(task)}">
                    <button type="button" class="del col-del" data-a-del-col="${j}" aria-label="Eliminar tarea ${escapeHtml(task)}">×</button>
                </div>
            </th>
        `)
        .join('');

    const bodyRows = st.resources
        .map((res, i) => {
            const cells = st.tasks
                .map((task, j) => {
                    const cell = st.matrix[i][j];
                    const forbClass = cell.forbidden ? ' is-forbidden' : '';
                    const disabled = cell.forbidden ? 'disabled' : '';
                    const val = cell.forbidden ? '' : (cell.value ?? '');
                    return `
                        <td>
                            <div class="assign-cell${forbClass}">
                                <input type="number" step="any" data-a-val="${i},${j}" aria-label="Valor (${escapeHtml(res)}, ${escapeHtml(task)})" value="${escapeHtml(val)}" ${disabled}>
                                <button type="button" class="forbid-btn${forbClass}" data-a-toggle-forbid="${i},${j}" title="${cell.forbidden ? 'Permitir asignación' : 'Marcar asignación prohibida'}" aria-label="Alternar prohibida (${escapeHtml(res)}, ${escapeHtml(task)})">${cell.forbidden ? '⊘' : '✓'}</button>
                            </div>
                        </td>
                    `;
                })
                .join('');

            return `
                <tr>
                    <td>
                        <input type="text" class="matrix-row-name" data-a-res-name="${i}" aria-label="Nombre recurso ${i + 1}" value="${escapeHtml(res)}">
                    </td>
                    ${cells}
                    <td>
                        <button type="button" class="del" data-a-del-row="${i}" aria-label="Eliminar recurso ${escapeHtml(res)}">×</button>
                    </td>
                </tr>
            `;
        })
        .join('');

    $('inputs').innerHTML = `
        <div class="config-grid">
            <label class="config-field">
                Objetivo
                <select id="a-objective">
                    <option value="" ${st.objective === '' ? 'selected' : ''}>Seleccione...</option>
                    <option value="min" ${st.objective === 'min' ? 'selected' : ''}>Minimización (costo / tiempo)</option>
                    <option value="max" ${st.objective === 'max' ? 'selected' : ''}>Maximización (ganancia / beneficio)</option>
                </select>
            </label>
            <label class="config-field">
                Variante del método húngaro
                <select id="a-variant">
                    <option value="" ${st.variant === '' ? 'selected' : ''}>Seleccione...</option>
                    <option value="classic" ${st.variant === 'classic' ? 'selected' : ''}>Húngaro clásico</option>
                    <option value="labels" ${st.variant === 'labels' ? 'selected' : ''}>Húngaro por etiquetas y caminos alternantes</option>
                </select>
            </label>
            <label class="config-field">
                Unidad
                <input id="a-unit" type="text" value="${escapeHtml(st.unit)}" placeholder="Ej. horas, Bs">
            </label>
            <label class="config-field">
                Penalización ficticia (por defecto 0)
                <input id="a-penalty" type="number" min="0" step="any" value="${escapeHtml(st.fictitiousPenalty)}">
            </label>
            <label class="config-check">
                <input id="a-require-tasks" type="checkbox" ${st.requireAllRealTasks ? 'checked' : ''}>
                Exigir atender todas las tareas reales (marcar infactible si faltan recursos)
            </label>
        </div>
        <div class="matrix-toolbar">
            <button type="button" class="secondary" data-a-add-row="true">+ Añadir recurso</button>
            <button type="button" class="secondary" data-a-add-col="true">+ Añadir tarea</button>
        </div>
        <div class="scroll">
            <table class="matrix-table">
                <thead>
                    <tr>
                        <th>Recurso \\ Tarea</th>
                        ${taskHeaders}
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    ${bodyRows}
                </tbody>
            </table>
        </div>
        <p class="muted">Use el botón ✓ / ⊘ en cada celda para permitir o prohibir una asignación sin confundirla con un valor cero. Permite matrices cuadradas y rectangulares.</p>
    `;
}

function syncAssignmentStateFromDom() {
    if (!assignmentState) {
        return;
    }
    const objEl = $('a-objective');
    if (!objEl) {
        return;
    }
    assignmentState.objective = assignmentState.isNewExercise
        ? objEl.value
        : (objEl.value === 'max' ? 'max' : 'min');
    assignmentState.variant = assignmentState.isNewExercise
        ? ($('a-variant')?.value ?? '')
        : ($('a-variant')?.value === 'labels' ? 'labels' : 'classic');
    assignmentState.unit = assignmentState.isNewExercise
        ? ($('a-unit')?.value ?? '').trim()
        : (($('a-unit')?.value ?? '').trim() || 'unidades');
    assignmentState.fictitiousPenalty = assignmentState.isNewExercise
        ? ($('a-penalty')?.value ?? '').trim()
        : ($('a-penalty')?.value ?? '0');
    assignmentState.requireAllRealTasks = Boolean($('a-require-tasks')?.checked);

    assignmentState.resources.forEach((_, i) => {
        const nameEl = document.querySelector(`[data-a-res-name="${i}"]`);
        if (nameEl) assignmentState.resources[i] = nameEl.value.trim();
    });

    assignmentState.tasks.forEach((_, j) => {
        const nameEl = document.querySelector(`[data-a-task-name="${j}"]`);
        if (nameEl) assignmentState.tasks[j] = nameEl.value.trim();
    });

    assignmentState.matrix.forEach((row, i) => {
        row.forEach((cell, j) => {
            if (!cell.forbidden) {
                const valEl = document.querySelector(`[data-a-val="${i},${j}"]`);
                if (valEl) cell.value = valEl.value.trim();
            }
        });
    });
}

function switchTab(mode, options = {}) {
    if (currentMode !== mode
        && currentMode !== MODES.TRANSPORT && currentMode !== MODES.ASSIGNMENT) {
        const draft = { rows: readInputRows() };
        if (currentMode === MODES.CRASHING) draft.target = $('target')?.value ?? '';
        if (currentMode === MODES.MST) draft.nodes = $('nodes')?.value ?? '';
        tableDrafts.set(currentMode, draft);
    }

    if (options.resetData) {
        newExerciseModes.delete(mode);
        tableDrafts.delete(mode);
    }

    currentMode = mode;
    showPlatformView('workspace');

    $('heading').textContent = TAB_NAMES[mode];
    $('desc').textContent = TAB_DESCRIPTIONS[mode];

    const isMatrixMode = mode === MODES.TRANSPORT || mode === MODES.ASSIGNMENT;
    if ($('add')) {
        $('add').hidden = isMatrixMode;
    }
    if ($('clear')) {
        $('clear').hidden = !isMatrixMode;
        $('clear').textContent = mode === MODES.ASSIGNMENT ? 'Limpiar matriz' : 'Limpiar datos';
    }

    if (mode === MODES.TRANSPORT) {
        if (!transportState || options.resetData) {
            transportState = cloneTransportBase();
        }
        renderTransportEditor();
        $('out').innerHTML = '';
        return;
    }

    if (mode === MODES.ASSIGNMENT) {
        if (!assignmentState || options.resetData) {
            assignmentState = cloneAssignmentBase();
        }
        renderAssignmentEditor();
        $('out').innerHTML = '';
        return;
    }

    const draft = tableDrafts.get(mode);
    const extraControl = mode === MODES.CRASHING
        ? `<label>Plazo objetivo (días): <input id="target" type="number" min="0" step="1" value="${escapeHtml(draft?.target ?? '30')}"></label>`
        : mode === MODES.MST
            ? `<label>Nodos (separados por coma): <input id="nodes" class="nodes-input" value="${escapeHtml(draft?.nodes ?? 'B,C,D,E,F,G')}"></label>`
            : '';

    const tableHeaders = TAB_HEADERS[mode].map((header) => `<th>${header}</th>`).join('');
    const helperText = mode === MODES.MST
        ? 'Los costos deben ser no negativos. Los nodos B, C, D, E, F y G representan LP-01, LP-02, CB-01, CB-02, SC-01 y SC-02 en el caso original.'
        : 'Use identificadores únicos y separe las predecesoras por comas. Deje vacío si no tiene predecesoras. Tiempos en días laborables.';

    $('inputs').innerHTML = `
        ${extraControl}
        <div class="scroll">
            <table>
                <thead>
                    <tr>${tableHeaders}<th></th></tr>
                </thead>
                <tbody id="rows"></tbody>
            </table>
        </div>
        <p class="muted">${helperText}</p>
    `;

    const rows = draft?.rows ?? getInitialRows(mode);
    rows.forEach(addRow);
    $('out').innerHTML = '';
}

function addRow(row = []) {
    const tr = document.createElement('tr');
    const numericStartIndex = currentMode === MODES.MST ? 2 : 3;

    const cellsHtml = TAB_HEADERS[currentMode]
        .map((header, colIndex) => {
            const inputType = colIndex >= numericStartIndex ? 'number' : 'text';
            const value = escapeHtml(row[colIndex] ?? '');
            return `<td><input aria-label="${escapeHtml(header)}" type="${inputType}" step="any" value="${value}"></td>`;
        })
        .join('');

    tr.innerHTML = `${cellsHtml}<td><button class="del" data-remove-row="true" aria-label="Eliminar fila">×</button></td>`;
    $('rows').append(tr);
}

function readInputRows() {
    return [...$('rows').rows].map((row) =>
        [...row.querySelectorAll('input')].map((input) => input.value.trim())
    );
}

// =============================================================================
// Parseo y validación de actividades
// =============================================================================

function normalizeId(id) {
    return String(id).trim().toUpperCase();
}

function parseActivities(rows) {
    if (!rows.length) {
        throw new Error('Añada actividades.');
    }

    const seenIds = new Set();

    return rows.map((row) => {
        const id = String(row[0] ?? '').trim();
        const label = String(row[1] ?? '').trim();
        const predText = String(row[2] ?? '').trim();
        const idKey = normalizeId(id);

        if (!id || seenIds.has(idKey) || id.includes(',')) {
            throw new Error('Identificadores vacíos, repetidos o inválidos.');
        }
        seenIds.add(idKey);

        const values = row.slice(3).map(parseNonNegativeNumber);
        const predecessors = predText ? predText.split(',').map((s) => s.trim()) : [];
        const predKeys = predecessors.map(normalizeId);

        if (new Set(predKeys).size !== predKeys.length) {
            throw new Error('Predecesoras duplicadas.');
        }

        if (currentMode === MODES.PERT && !(values[0] <= values[1] && values[1] <= values[2])) {
            throw new Error('Se requiere a ≤ m ≤ b.');
        }

        if (currentMode === MODES.CRASHING) {
            const [normalTime, minTime, normalCost, crashCost] = values;
            const invalidIntegers = !Number.isInteger(normalTime) || !Number.isInteger(minTime);
            const invalidBounds = minTime > normalTime || crashCost < normalCost;
            const invalidUnchangedCost = normalTime === minTime && crashCost !== normalCost;

            if (invalidIntegers || invalidBounds || invalidUnchangedCost) {
                throw new Error('Compresión: tiempos enteros, mínimo ≤ normal y costo acelerado ≥ normal; si no hay reducción, los costos deben coincidir.');
            }
        }

        const duration = currentMode === MODES.PERT
            ? (values[0] + 4 * values[1] + values[2]) / 6
            : values[0];

        return {
            id,
            label,
            pred: predecessors,
            v: values,
            d: duration
        };
    });
}

// =============================================================================
// Algoritmo CPM / PERT
// =============================================================================

function computeSchedule(activities, durations = activities.map((act) => act.d)) {
    const idToIndex = new Map(activities.map((act, index) => [normalizeId(act.id), index]));

    const predecessors = activities.map((act) =>
        act.pred.map((predId) => {
            const predKey = normalizeId(predId);
            if (!idToIndex.has(predKey)) {
                throw new Error(`Predecesora inexistente: ${predId}`);
            }
            return idToIndex.get(predKey);
        })
    );

    const successors = activities.map(() => []);
    predecessors.forEach((preds, actIndex) => {
        preds.forEach((predIndex) => successors[predIndex].push(actIndex));
    });

    // Orden topológico
    const order = [];
    const visited = new Set();

    while (order.length < activities.length) {
        const nextIndex = activities.findIndex(
            (_, idx) => !visited.has(idx) && predecessors[idx].every((predIdx) => visited.has(predIdx))
        );
        if (nextIndex < 0) {
            throw new Error('Las precedencias contienen un ciclo.');
        }
        visited.add(nextIndex);
        order.push(nextIndex);
    }

    // Pasada hacia adelante (ES, EF y nivel topológico)
    const es = [];
    const ef = [];
    const level = [];

    for (const i of order) {
        es[i] = Math.max(0, ...predecessors[i].map((j) => ef[j]));
        ef[i] = es[i] + durations[i];
        level[i] = Math.max(0, ...predecessors[i].map((j) => level[j] + 1));
    }

    const totalDuration = Math.max(...ef);

    // Pasada hacia atrás (LF, LS)
    const ls = [];
    const lf = [];

    for (const i of [...order].reverse()) {
        lf[i] = successors[i].length
            ? Math.min(...successors[i].map((j) => ls[j]))
            : totalDuration;
        ls[i] = lf[i] - durations[i];
    }

    const slack = ls.map((startLate, i) => startLate - es[i]);

    // Reconstrucción de una ruta crítica
    const criticalPath = [];
    let current = order.find((i) => !successors[i].length && Math.abs(ef[i] - totalDuration) < EPS);

    while (current !== undefined) {
        criticalPath.unshift(activities[current].id);
        current = predecessors[current].find(
            (j) => Math.abs(ef[j] - es[current]) < EPS && Math.abs(slack[j]) < EPS
        );
    }

    return {
        T: totalDuration,
        es,
        ef,
        ls,
        lf,
        slack,
        level,
        p: predecessors,
        s: successors,
        order,
        path: criticalPath,
        d: durations
    };
}

function segmentIntersectsRect(x1, y1, x2, y2, rxMin, ryMin, rxMax, ryMax) {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
        [-dx, x1 - rxMin],
        [dx, rxMax - x1],
        [-dy, y1 - ryMin],
        [dy, ryMax - y1]
    ];

    for (const [p, q] of checks) {
        if (Math.abs(p) < 1e-9) {
            if (q < 0) {
                return false;
            }
        } else {
            const r = q / p;
            if (p < 0) {
                if (r > t1) {
                    return false;
                }
                if (r > t0) {
                    t0 = r;
                }
            } else {
                if (r < t0) {
                    return false;
                }
                if (r < t1) {
                    t1 = r;
                }
            }
        }
    }

    return t0 <= t1;
}

function sampleCubicBezier(sx, sy, cx1, cy1, cx2, cy2, tx, ty, steps = 20) {
    const points = [];
    for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        const mt = 1 - t;
        const x = mt * mt * mt * sx + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * tx;
        const y = mt * mt * mt * sy + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * ty;
        points.push([x, y]);
    }
    return points;
}

function renderGraphContainer(svgHtml, baseWidth) {
    return `
        <div class="graph-box" data-zoom="1" style="--svg-w: ${baseWidth}px; --zoom: 1;">
            <div class="graph-toolbar" role="group" aria-label="Controles de zoom del grafo">
                <span class="graph-hint">Desliza para explorar el grafo</span>
                <div class="graph-zoom-controls">
                    <button type="button" class="secondary zoom-btn" data-zoom-action="out" aria-label="Alejar grafo">−</button>
                    <button type="button" class="secondary zoom-btn zoom-reset" data-zoom-action="reset" aria-label="Restablecer zoom">100%</button>
                    <button type="button" class="secondary zoom-btn" data-zoom-action="in" aria-label="Acercar grafo">+</button>
                </div>
            </div>
            <div class="scroll graph-scroll">
                ${svgHtml}
            </div>
        </div>
    `;
}

function renderActivityGraph(activities, schedule) {
    const groups = [];
    schedule.level.forEach((lvl, idx) => {
        (groups[lvl] ??= []).push(idx);
    });

    // Ordenamiento vertical por baricentro para reducir cruces de flechas
    const rowRank = [];
    groups[0].forEach((actIdx, pos) => {
        rowRank[actIdx] = pos;
    });
    for (let lvl = 1; lvl < groups.length; lvl++) {
        groups[lvl].sort((a, b) => {
            const avgPredRank = (idx) => {
                const preds = schedule.p[idx];
                return preds.length
                    ? preds.reduce((sum, predIdx) => sum + rowRank[predIdx], 0) / preds.length
                    : 0;
            };
            const diff = avgPredRank(a) - avgPredRank(b);
            return Math.abs(diff) > 1e-6 ? diff : a - b;
        });
        groups[lvl].forEach((actIdx, pos) => {
            rowRank[actIdx] = pos;
        });
    }

    const maxIdLen = Math.max(1, ...activities.map((act) => act.id.length));
    const nodeW = Math.min(120, Math.max(68, maxIdLen * 8 + 20));
    const maxNodeDegree = Math.max(
        1,
        ...activities.map((_, i) => Math.max(schedule.p[i].length, schedule.s[i].length))
    );
    const nodeH = Math.max(50, maxNodeDegree > 4 ? maxNodeDegree * 10 + 14 : 50);
    const halfW = nodeW / 2;
    const halfH = nodeH / 2;

    const maxGroupSize = Math.max(1, ...groups.map((g) => g.length));
    const colStep = Math.max(nodeW + 72, 136);
    const rowStep = Math.max(nodeH + 42, 92 + Math.min(28, (maxNodeDegree - 1) * 6));
    const centerY = ((maxGroupSize - 1) * rowStep) / 2;

    const positions = [];
    groups.forEach((group, lvl) => {
        const x = lvl * colStep;
        const totalH = (group.length - 1) * rowStep;
        group.forEach((actIndex, posInGroup) => {
            const y = centerY - totalH / 2 + posInGroup * rowStep;
            positions[actIndex] = [x, y];
        });
    });

    // Construir lista de aristas y asignar puertos distribuidos en los contornos
    const edges = [];
    schedule.p.forEach((preds, toIdx) => {
        preds.forEach((fromIdx) => {
            const isCritical =
                Math.abs(schedule.slack[toIdx]) < EPS &&
                Math.abs(schedule.slack[fromIdx]) < EPS &&
                Math.abs(schedule.ef[fromIdx] - schedule.es[toIdx]) < EPS;

            edges.push({
                from: fromIdx,
                to: toIdx,
                isCritical,
                sx: 0,
                sy: 0,
                tx: 0,
                ty: 0
            });
        });
    });

    const outByNode = activities.map(() => []);
    const inByNode = activities.map(() => []);
    edges.forEach((edge) => {
        outByNode[edge.from].push(edge);
        inByNode[edge.to].push(edge);
    });

    outByNode.forEach((list, nodeIdx) => {
        const [x1, y1] = positions[nodeIdx];
        list.sort((a, b) => {
            const dy = positions[a.to][1] - positions[b.to][1];
            return Math.abs(dy) > 1e-6 ? dy : positions[a.to][0] - positions[b.to][0];
        });
        const span = Math.min(halfH - 6, 7 * (list.length - 1));
        list.forEach((edge, k) => {
            const offset = list.length === 1 ? 0 : -span + (2 * span * k) / (list.length - 1);
            edge.sx = x1 + halfW;
            edge.sy = y1 + offset;
        });
    });

    inByNode.forEach((list, nodeIdx) => {
        const [x2, y2] = positions[nodeIdx];
        list.sort((a, b) => {
            const dy = positions[a.from][1] - positions[b.from][1];
            return Math.abs(dy) > 1e-6 ? dy : positions[b.from][0] - positions[a.from][0];
        });
        const span = Math.min(halfH - 6, 7 * (list.length - 1));
        list.forEach((edge, k) => {
            const offset = list.length === 1 ? 0 : -span + (2 * span * k) / (list.length - 1);
            edge.tx = x2 - halfW - 1;
            edge.ty = y2 + offset;
        });
    });

    const nodeClearsCurve = (samples, fromIdx, toIdx) => {
        const padX = halfW + 10;
        const padY = halfH + 10;

        for (let idx = 0; idx < activities.length; idx++) {
            if (idx === fromIdx || idx === toIdx) {
                continue;
            }
            const [nx, ny] = positions[idx];
            for (let s = 1; s < samples.length - 1; s++) {
                const [px, py] = samples[s];
                if (
                    px >= nx - padX &&
                    px <= nx + padX &&
                    py >= ny - padY &&
                    py <= ny + padY
                ) {
                    return false;
                }
            }
        }
        return true;
    };

    const placedStraight = [];
    const placedCurves = [];
    const routedEdges = [];

    const curveClearsExisting = (samples) => {
        for (const otherSamples of placedCurves) {
            for (let s = 3; s <= samples.length - 4; s++) {
                const [px, py] = samples[s];
                for (let o = 3; o <= otherSamples.length - 4; o++) {
                    const [ox, oy] = otherSamples[o];
                    if (Math.hypot(px - ox, py - oy) < 12) {
                        return false;
                    }
                }
            }
        }
        return true;
    };

    const straightOverlapsExisting = (edge) => {
        const mx = (edge.sx + edge.tx) / 2;
        const my = (edge.sy + edge.ty) / 2;
        const angle = Math.atan2(edge.ty - edge.sy, edge.tx - edge.sx);

        return placedStraight.some((other) => {
            const omx = (other.sx + other.tx) / 2;
            const omy = (other.sy + other.ty) / 2;
            const oAngle = Math.atan2(other.ty - other.sy, other.tx - other.sx);
            return Math.hypot(mx - omx, my - omy) < 14 && Math.abs(angle - oAngle) < 0.2;
        });
    };

    // Enrutar primero las aristas críticas o en orden topológico determinista
    const orderedEdges = [...edges].sort((a, b) => {
        const spanA = schedule.level[a.to] - schedule.level[a.from];
        const spanB = schedule.level[b.to] - schedule.level[b.from];
        return spanA - spanB;
    });

    for (const edge of orderedEdges) {
        const { sx, sy, tx, ty, from, to } = edge;
        const hitNodes = [];

        for (let idx = 0; idx < activities.length; idx++) {
            if (idx === from || idx === to) {
                continue;
            }
            const [nx, ny] = positions[idx];
            if (segmentIntersectsRect(sx, sy, tx, ty, nx - halfW - 12, ny - halfH - 12, nx + halfW + 12, ny + halfH + 12)) {
                hitNodes.push(idx);
            }
        }

        const needsCurve = hitNodes.length > 0 || straightOverlapsExisting(edge);

        if (!needsCurve) {
            placedStraight.push(edge);
            routedEdges.push({
                edge,
                isCurve: false,
                points: [[sx, sy], [tx, ty]]
            });
            continue;
        }

        const midY = (sy + ty) / 2;
        const lvlFrom = schedule.level[from];
        const lvlTo = schedule.level[to];
        const corridorNodes = hitNodes.length
            ? hitNodes
            : activities
                .map((_, idx) => idx)
                .filter((idx) => schedule.level[idx] > lvlFrom && schedule.level[idx] < lvlTo);

        const obsTop = corridorNodes.length
            ? Math.min(...corridorNodes.map((idx) => positions[idx][1] - halfH))
            : midY;
        const obsBot = corridorNodes.length
            ? Math.max(...corridorNodes.map((idx) => positions[idx][1] + halfH))
            : midY;

        const baseAboveY = Math.min(sy, ty, obsTop) - 26;
        const baseBelowY = Math.max(sy, ty, obsBot) + 26;
        const preferAbove = Math.abs(baseAboveY - midY) === Math.abs(baseBelowY - midY)
            ? midY <= centerY
            : Math.abs(baseAboveY - midY) < Math.abs(baseBelowY - midY);

        const directions = preferAbove ? [-1, 1] : [1, -1];
        const dx = tx - sx;
        const cx1 = sx + dx * 0.28;
        const cx2 = tx - dx * 0.28;

        let chosen = null;

        for (let lane = 0; lane < 18 && !chosen; lane++) {
            for (const dir of directions) {
                const basePeak = dir < 0 ? baseAboveY : baseBelowY;
                const peakY = basePeak + dir * lane * 20;
                const ctrlY = (peakY - 0.125 * (sy + ty)) / 0.75;
                const samples = sampleCubicBezier(sx, sy, cx1, ctrlY, cx2, ctrlY, tx, ty, 22);

                if (nodeClearsCurve(samples, from, to) && curveClearsExisting(samples)) {
                    chosen = { cx1, cy1: ctrlY, cx2, cy2: ctrlY, samples };
                    break;
                }
            }
        }

        if (!chosen) {
            const fallbackDir = preferAbove ? -1 : 1;
            const peakY = (fallbackDir < 0 ? baseAboveY : baseBelowY) + fallbackDir * 24;
            const ctrlY = (peakY - 0.125 * (sy + ty)) / 0.75;
            chosen = {
                cx1,
                cy1: ctrlY,
                cx2,
                cy2: ctrlY,
                samples: sampleCubicBezier(sx, sy, cx1, ctrlY, cx2, ctrlY, tx, ty, 22)
            };
        }

        placedCurves.push(chosen.samples);
        routedEdges.push({
            edge,
            isCurve: true,
            cx1: chosen.cx1,
            cy1: chosen.cy1,
            cx2: chosen.cx2,
            cy2: chosen.cy2,
            points: chosen.samples
        });
    }

    // Dibujar primero las conexiones no críticas y al final las críticas
    routedEdges.sort((a, b) => Number(a.edge.isCritical) - Number(b.edge.isCritical));

    const linesHtml = routedEdges
        .map((item) => {
            const { sx, sy, tx, ty, isCritical } = item.edge;
            const stroke = isCritical ? '#b33d36' : '#8296a4';
            const marker = isCritical ? 'url(#arrow-critical)' : 'url(#arrow-normal)';

            if (!item.isCurve) {
                return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${stroke}" stroke-width="2" marker-end="${marker}"/>`;
            }

            return `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${item.cx1.toFixed(1)} ${item.cy1.toFixed(1)}, ${item.cx2.toFixed(1)} ${item.cy2.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="2" marker-end="${marker}"/>`;
        })
        .join('');

    const nodesHtml = activities
        .map((act, i) => {
            const [x, y] = positions[i];
            const isCritical = Math.abs(schedule.slack[i]) < EPS;
            const fill = isCritical ? '#ffe6e1' : '#e6eef4';
            const stroke = isCritical ? '#b33d36' : '#8296a4';

            return `
                <rect x="${x - halfW}" y="${y - halfH}" width="${nodeW}" height="${nodeH}" rx="7" fill="${fill}" stroke="${stroke}"/>
                <text x="${x}" y="${y - 3}" text-anchor="middle" font-size="13">${escapeHtml(act.id)}</text>
                <text x="${x}" y="${y + 13}" text-anchor="middle" font-size="11">${formatNumber(schedule.d[i])} d</text>
            `;
        })
        .join('');

    // Calcular viewBox dinámico para evitar recortes en curvas
    let minX = Math.min(...positions.map(([x]) => x - halfW));
    let maxX = Math.max(...positions.map(([x]) => x + halfW));
    let minY = Math.min(...positions.map(([, y]) => y - halfH));
    let maxY = Math.max(...positions.map(([, y]) => y + halfH));

    routedEdges.forEach((item) => {
        item.points.forEach(([px, py]) => {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
        });
    });

    const pad = 24;
    let vbX = Math.floor(minX - pad);
    let vbY = Math.floor(minY - pad);
    let vbW = Math.ceil(maxX - minX + pad * 2);
    let vbH = Math.ceil(maxY - minY + pad * 2);

    if (vbW < 560) {
        vbX -= Math.floor((560 - vbW) / 2);
        vbW = 560;
    }
    if (vbH < 150) {
        vbY -= Math.floor((150 - vbH) / 2);
        vbH = 150;
    }

    const svgHtml = `
        <svg class="graph-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="img" aria-label="Red de actividades en nodos">
            <defs>
                <marker id="arrow-normal" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                    <path d="M0 0.5L7 3.5L0 6.5Z" fill="#8296a4"/>
                </marker>
                <marker id="arrow-critical" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                    <path d="M0 0.5L7 3.5L0 6.5Z" fill="#b33d36"/>
                </marker>
            </defs>
            ${linesHtml}
            ${nodesHtml}
        </svg>
    `;

    return `
        ${renderGraphContainer(svgHtml, vbW)}
        <p class="muted">Representación actividad-en-nodo; rojo = actividad crítica. Equivalente en precedencias a la red del informe.</p>
    `;
}

function renderScheduleTable(activities, schedule) {
    const headers = ['Act.', 'Duración', 'Inicio temprano', 'Fin temprano', 'Inicio tardío', 'Fin tardío', 'Holgura'];
    const rows = activities.map((act, i) => [
        act.id,
        ...[
            schedule.d[i],
            schedule.es[i],
            schedule.ef[i],
            schedule.ls[i],
            schedule.lf[i],
            schedule.slack[i]
        ].map(formatNumber)
    ]);

    return renderTable(headers, rows);
}

function renderFriendlyScheduleTable(activities, schedule) {
    const headers = [
        'Actividad',
        'Duración de la actividad (días)',
        'Retraso permitido',
        'Estado de la actividad'
    ];
    const headHtml = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('');

    const bodyHtml = activities
        .map((act, i) => {
            const rawSlack = schedule.slack[i];
            const displaySlack = Math.abs(rawSlack) < EPS || rawSlack <= 0 ? 0 : rawSlack;
            const isCritical = displaySlack === 0;

            const durationText = formatNumber(schedule.d[i]);
            let delayText;
            let statusText;

            if (isCritical) {
                delayText = 'No puede tener ningún día de retraso';
                statusText = 'Actividad crítica';
            } else {
                const formattedSlack = formatNumber(displaySlack);
                const unit = formattedSlack === '1' ? 'día' : 'días';
                delayText = `Puede retrasarse hasta ${formattedSlack} ${unit}`;
                statusText = 'Actividad no crítica';
            }

            const rowClass = isCritical ? ' class="row-critical"' : '';
            const delayClass = isCritical ? 'delay-critical' : 'delay-ok';
            const statusClass = isCritical ? 'status-critical' : 'status-ok';

            return `
                <tr${rowClass}>
                    <td>${escapeHtml(act.id)}</td>
                    <td>${escapeHtml(durationText)}</td>
                    <td><span class="${delayClass}">${escapeHtml(delayText)}</span></td>
                    <td><span class="${statusClass}">${escapeHtml(statusText)}</span></td>
                </tr>
            `;
        })
        .join('');

    return `<div class="scroll"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`;
}

function renderScheduleLegend() {
    return `
        <div class="legend" aria-label="Leyenda de estados de actividad">
            <p><span class="legend-dot legend-critical" aria-hidden="true"></span><strong>Rojo:</strong> actividad crítica que no admite retrasos sin afectar el plazo del proyecto.</p>
            <p><span class="legend-dot legend-ok" aria-hidden="true"></span><strong>Verde:</strong> actividad no crítica que dispone de un margen de retraso determinado por su holgura total, sujeto al cumplimiento de las demás actividades.</p>
        </div>
    `;
}

function renderScheduleResult(activities, schedule) {
    const criticalActivities = activities
        .filter((_, i) => Math.abs(schedule.slack[i]) < EPS)
        .map((act) => act.id)
        .join(', ');

    const summaryHtml = renderMetrics([
        ['Duración', `${formatNumber(schedule.T)} días`],
        ['Una ruta crítica', schedule.path.join('–')],
        ['Actividades críticas', criticalActivities]
    ]);

    return (
        summaryHtml +
        renderActivityGraph(activities, schedule) +
        renderFriendlyScheduleTable(activities, schedule) +
        renderScheduleLegend() +
        `<details class="details-panel"><summary>Ver cálculos detallados</summary>${renderScheduleTable(activities, schedule)}</details>`
    );
}

// =============================================================================
// Compresión de costos (Crashing)
// =============================================================================

function solveCrashing(activities, targetDuration) {
    const normalDurations = activities.map((act) => act.d);
    const minDurations = activities.map((act) => act.v[1]);
    const slopes = activities.map((act) =>
        act.d === act.v[1] ? 0 : (act.v[3] - act.v[2]) / (act.d - act.v[1])
    );

    const normalSchedule = computeSchedule(activities);
    const minSchedule = computeSchedule(activities, minDurations);

    if (targetDuration < minSchedule.T - EPS) {
        throw new Error(`Plazo imposible. Duración mínima alcanzable: ${formatNumber(minSchedule.T)} días.`);
    }

    const totalCombinations = normalDurations.reduce(
        (acc, dur, i) => acc * (dur - minDurations[i] + 1),
        1
    );

    if (totalCombinations > MAX_CRASH_COMBINATIONS) {
        throw new Error('Demasiadas combinaciones para la búsqueda exacta local (límite: 500.000). Reduzca el tamaño del escenario.');
    }

    const currentDurations = [...normalDurations];
    let bestDurations = null;
    let bestExtraCost = Infinity;
    let evaluatedCount = 0;

    function search(index, accumulatedCost) {
        if (accumulatedCost >= bestExtraCost - EPS) {
            return;
        }

        if (index === activities.length) {
            evaluatedCount++;
            const candidate = computeSchedule(activities, currentDurations);
            if (candidate.T <= targetDuration + EPS) {
                bestDurations = [...currentDurations];
                bestExtraCost = accumulatedCost;
            }
            return;
        }

        const maxReduction = normalDurations[index] - minDurations[index];
        for (let reduction = 0; reduction <= maxReduction; reduction++) {
            currentDurations[index] = normalDurations[index] - reduction;
            search(index + 1, accumulatedCost + reduction * slopes[index]);
        }
    }

    search(0, 0);

    const optimizedSchedule = computeSchedule(activities, bestDurations);
    const baseDirectCost = activities.reduce((sum, act) => sum + act.v[2], 0);
    const reductionPct = normalSchedule.T
        ? (100 * (normalSchedule.T - optimizedSchedule.T)) / normalSchedule.T
        : 0;

    const metricsHtml = renderMetrics([
        ['Plazo normal', `${formatNumber(normalSchedule.T)} días`],
        ['Plazo optimizado', `${formatNumber(optimizedSchedule.T)} días`],
        ['Costo adicional mínimo', `Bs ${formatNumber(bestExtraCost)}`],
        ['Costo directo total', `Bs ${formatNumber(baseDirectCost + bestExtraCost)}`]
    ]);

    const crashingTableHtml = renderTable(
        ['Act.', 'Normal', 'Final', 'Reducción', 'Bs/día', 'Costo adicional (Bs)'],
        activities.map((act, i) => {
            const reduction = normalDurations[i] - bestDurations[i];
            return [
                act.id,
                normalDurations[i],
                bestDurations[i],
                reduction,
                formatNumber(slopes[i]),
                formatNumber(reduction * slopes[i])
            ];
        })
    );

    const validationNote = `
        <p>
            Validación: búsqueda exacta de reducciones enteras con poda por costo; ${evaluatedCount} combinaciones completas evaluadas.
            Se respeta el plazo objetivo y los tiempos mínimos. Reducción: ${formatNumber(reductionPct)} %.
            Pueden existir soluciones óptimas alternativas.
        </p>
    `;

    return (
        metricsHtml +
        crashingTableHtml +
        validationNote +
        renderActivityGraph(activities, optimizedSchedule) +
        renderScheduleTable(activities, optimizedSchedule)
    );
}

// =============================================================================
// Árbol de expansión mínima (Kruskal)
// =============================================================================

function solveMst(rows) {
    const nodes = $('nodes').value.split(',').map((s) => s.trim());

    if (nodes.some((n) => !n) || new Set(nodes).size !== nodes.length || nodes.length < 2) {
        throw new Error('Ingrese al menos dos nodos únicos.');
    }

    const parent = new Map(nodes.map((node) => [node, node]));
    const findRoot = (node) => {
        while (parent.get(node) !== node) {
            node = parent.get(node);
        }
        return node;
    };

    const sortedEdges = rows
        .map(([from, to, cost]) => {
            if (!parent.has(from) || !parent.has(to) || from === to) {
                throw new Error('Enlace con nodo inexistente o bucle.');
            }
            return { a: from, b: to, c: parseNonNegativeNumber(cost) };
        })
        .sort((edgeA, edgeB) => edgeA.c - edgeB.c);

    const accepted = [];
    const steps = [];
    let totalCost = 0;

    for (const edge of sortedEdges) {
        let decision;

        if (accepted.length === nodes.length - 1) {
            decision = 'No necesario';
        } else if (findRoot(edge.a) === findRoot(edge.b)) {
            decision = 'Rechazado: ciclo';
        } else {
            parent.set(findRoot(edge.a), findRoot(edge.b));
            accepted.push(edge);
            totalCost += edge.c;
            decision = 'Aceptado';
        }

        steps.push([`${edge.a}–${edge.b}`, formatNumber(edge.c), decision, formatNumber(totalCost)]);
    }

    if (accepted.length !== nodes.length - 1) {
        throw new Error('La red es disconexa: no existe árbol de expansión para todos los nodos.');
    }

    const allEdgesCost = sortedEdges.reduce((sum, edge) => sum + edge.c, 0);
    const reductionPct = allEdgesCost
        ? `${formatNumber((100 * (allEdgesCost - totalCost)) / allEdgesCost)} %`
        : 'No aplica';

    function drawNetwork(edgeList) {
        const width = 700;
        const height = 360;
        const positions = new Map(
            nodes.map((node, i) => [
                node,
                [
                    350 + 245 * Math.cos((2 * Math.PI * i) / nodes.length - Math.PI / 2),
                    180 + 130 * Math.sin((2 * Math.PI * i) / nodes.length - Math.PI / 2)
                ]
            ])
        );

        const edgesSvg = edgeList
            .map((edge) => {
                const [x1, y1] = positions.get(edge.a);
                const [x2, y2] = positions.get(edge.b);
                return `
                    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#176b78" stroke-width="2"/>
                    <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 5}" text-anchor="middle" font-size="12" paint-order="stroke" stroke="white" stroke-width="4" fill="#183047">${formatNumber(edge.c)}</text>
                `;
            })
            .join('');

        const nodesSvg = nodes
            .map((node) => {
                const [x, y] = positions.get(node);
                return `
                    <circle cx="${x}" cy="${y}" r="22" fill="#edf5f5" stroke="#176b78" stroke-width="2"/>
                    <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14">${escapeHtml(node)}</text>
                `;
            })
            .join('');

        const svgHtml = `<svg class="graph-svg" viewBox="0 0 ${width} ${height}">${edgesSvg}${nodesSvg}</svg>`;
        return renderGraphContainer(svgHtml, width);
    }

    const metricsHtml = renderMetrics([
        ['Enlaces seleccionados', `${accepted.length} / ${sortedEdges.length}`],
        ['Costo mínimo', `Bs ${formatNumber(totalCost)}`],
        ['Reducción frente a todos', reductionPct]
    ]);

    return (
        metricsHtml +
        '<h3>Red inicial</h3>' +
        drawNetwork(sortedEdges) +
        '<h3>Iteraciones de Kruskal</h3>' +
        renderTable(['Enlace', 'Costo', 'Decisión', 'Acumulado'], steps) +
        '<h3>Árbol final</h3>' +
        drawNetwork(accepted) +
        `<p>Validación: ${nodes.length} nodos conectados, ${accepted.length} enlaces (n − 1), sin ciclos. Costo de todos los candidatos: Bs ${formatNumber(allEdgesCost)}. La reducción no representa un ahorro histórico ni incluye redundancia.</p>`
    );
}

// =============================================================================
// Grafo bipartito (Transporte y Asignación)
// =============================================================================

function renderBipartiteGraph({ leftNodes, rightNodes, links, ariaLabel }) {
    const maxLeftLen = Math.max(6, ...leftNodes.map((n) => n.label.length));
    const maxRightLen = Math.max(6, ...rightNodes.map((n) => n.label.length));
    const leftW = Math.min(180, Math.max(110, maxLeftLen * 7.5 + 24));
    const rightW = Math.min(180, Math.max(110, maxRightLen * 7.5 + 24));
    const nodeH = 46;
    const leftHalfW = leftW / 2;
    const rightHalfW = rightW / 2;
    const halfH = nodeH / 2;

    const leftDegrees = leftNodes.map((_, i) => links.filter((l) => l.from === i).length);
    const rightDegrees = rightNodes.map((_, j) => links.filter((l) => l.to === j).length);
    const maxDegree = Math.max(1, ...leftDegrees, ...rightDegrees);

    const rowStep = Math.max(68, 58 + maxDegree * 6);
    const maxRows = Math.max(leftNodes.length, rightNodes.length);
    const totalHeight = Math.max(160, (maxRows - 1) * rowStep + nodeH + 40);
    const centerY = totalHeight / 2;

    const gapX = Math.max(250, 200 + links.length * 10);
    const leftCenterX = 30 + leftHalfW;
    const rightCenterX = leftCenterX + leftHalfW + gapX + rightHalfW;

    const leftPositions = leftNodes.map((_, i) => {
        const span = (leftNodes.length - 1) * rowStep;
        return [leftCenterX, centerY - span / 2 + i * rowStep];
    });
    const rightPositions = rightNodes.map((_, j) => {
        const span = (rightNodes.length - 1) * rowStep;
        return [rightCenterX, centerY - span / 2 + j * rowStep];
    });

    const outByLeft = leftNodes.map(() => []);
    const inByRight = rightNodes.map(() => []);
    links.forEach((link, idx) => {
        outByLeft[link.from].push({ ...link, idx });
        inByRight[link.to].push({ ...link, idx });
    });

    const enrichedLinks = links.map((link, idx) => ({
        ...link,
        idx,
        sx: leftCenterX + leftHalfW,
        sy: leftPositions[link.from][1],
        tx: rightCenterX - rightHalfW - 1,
        ty: rightPositions[link.to][1]
    }));

    outByLeft.forEach((list, i) => {
        list.sort((a, b) => rightPositions[a.to][1] - rightPositions[b.to][1]);
        const span = Math.min(halfH - 6, 6 * (list.length - 1));
        list.forEach((item, k) => {
            const target = enrichedLinks[item.idx];
            target.sy = leftPositions[i][1] + (list.length === 1 ? 0 : -span + (2 * span * k) / (list.length - 1));
        });
    });

    inByRight.forEach((list, j) => {
        list.sort((a, b) => leftPositions[a.from][1] - leftPositions[b.from][1]);
        const span = Math.min(halfH - 6, 6 * (list.length - 1));
        list.forEach((item, k) => {
            const target = enrichedLinks[item.idx];
            target.ty = rightPositions[j][1] + (list.length === 1 ? 0 : -span + (2 * span * k) / (list.length - 1));
        });
    });

    // Determinar curvatura y posición de etiquetas sin superposición
    const placedLabels = [];
    const labelTs = [0.5, 0.36, 0.64, 0.28, 0.72];

    const evalCurve = (l, t) => {
        if (!l.isCurve) {
            return [l.sx + (l.tx - l.sx) * t, l.sy + (l.ty - l.sy) * t];
        }
        const mt = 1 - t;
        const x = mt * mt * mt * l.sx + 3 * mt * mt * t * l.cx1 + 3 * mt * t * t * l.cx2 + t * t * t * l.tx;
        const y = mt * mt * mt * l.sy + 3 * mt * mt * t * l.cy1 + 3 * mt * t * t * l.cy2 + t * t * t * l.ty;
        return [x, y];
    };

    enrichedLinks.forEach((link, idx) => {
        const crossings = enrichedLinks.filter((other, oIdx) =>
            oIdx !== idx &&
            ((other.sy < link.sy && other.ty > link.ty) || (other.sy > link.sy && other.ty < link.ty))
        ).length;

        const sameBandCount = enrichedLinks.filter((other, oIdx) =>
            oIdx < idx && Math.abs((other.sy + other.ty) / 2 - (link.sy + link.ty) / 2) < 16
        ).length;

        const needsCurve = crossings > 0 || sameBandCount > 0 || (outByLeft[link.from].length > 1 && inByRight[link.to].length > 1);
        link.isCurve = needsCurve;

        if (needsCurve) {
            const dir = (link.sy + link.ty) / 2 <= centerY ? -1 : 1;
            const arcOffset = dir * (22 + sameBandCount * 22);
            const dx = link.tx - link.sx;
            link.cx1 = link.sx + dx * 0.32;
            link.cy1 = link.sy + arcOffset * 0.85;
            link.cx2 = link.tx - dx * 0.32;
            link.cy2 = link.ty + arcOffset * 0.85;
        }

        let chosenPos = evalCurve(link, labelTs[idx % labelTs.length]);
        for (const t of labelTs) {
            const candidate = evalCurve(link, t);
            const overlaps = placedLabels.some(
                ([lx, ly]) => Math.abs(lx - candidate[0]) < 64 && Math.abs(ly - candidate[1]) < 22
            );
            if (!overlaps) {
                chosenPos = candidate;
                break;
            }
        }
        let guard = 0;
        while (
            guard < 6 &&
            placedLabels.some(([lx, ly]) => Math.abs(lx - chosenPos[0]) < 64 && Math.abs(ly - chosenPos[1]) < 22)
        ) {
            chosenPos = [chosenPos[0], chosenPos[1] + (guard % 2 === 0 ? -22 : 22) * (Math.floor(guard / 2) + 1)];
            guard++;
        }
        link.labelPos = chosenPos;
        placedLabels.push(chosenPos);
    });

    const edgesHtml = enrichedLinks
        .map((link) => {
            const stroke = link.isFictitious ? '#8a6d3b' : '#176b78';
            const dash = link.isFictitious ? ' stroke-dasharray="5 4"' : '';
            const marker = link.isFictitious ? 'url(#bip-arrow-fict)' : 'url(#bip-arrow-real)';
            const geom = link.isCurve
                ? `<path d="M ${link.sx.toFixed(1)} ${link.sy.toFixed(1)} C ${link.cx1.toFixed(1)} ${link.cy1.toFixed(1)}, ${link.cx2.toFixed(1)} ${link.cy2.toFixed(1)}, ${link.tx.toFixed(1)} ${link.ty.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="2"${dash} marker-end="${marker}"/>`
                : `<line x1="${link.sx.toFixed(1)}" y1="${link.sy.toFixed(1)}" x2="${link.tx.toFixed(1)}" y2="${link.ty.toFixed(1)}" stroke="${stroke}" stroke-width="2"${dash} marker-end="${marker}"/>`;

            const [lx, ly] = link.labelPos;
            const textLen = Math.max(44, link.label.length * 6.8 + 14);
            return `
                ${geom}
                <rect x="${(lx - textLen / 2).toFixed(1)}" y="${(ly - 10).toFixed(1)}" width="${textLen.toFixed(1)}" height="20" rx="10" fill="#ffffff" stroke="${stroke}" stroke-width="1"/>
                <text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#183047">${escapeHtml(link.label)}</text>
            `;
        })
        .join('');

    const renderNodeList = (nodes, positions, width, halfW) =>
        nodes
            .map((node, idx) => {
                const [x, y] = positions[idx];
                const fill = node.isFictitious ? '#fff8e6' : '#e6eef4';
                const stroke = node.isFictitious ? '#b8860b' : '#176b78';
                const dash = node.isFictitious ? ' stroke-dasharray="5 4"' : '';
                const sub = node.sublabel ? `<text x="${x}" y="${y + 13}" text-anchor="middle" font-size="10.5" fill="#52697a">${escapeHtml(node.sublabel)}</text>` : '';
                const titleY = node.sublabel ? y - 3 : y + 4;

                return `
                    <rect x="${x - halfW}" y="${y - halfH}" width="${width}" height="${nodeH}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.6"${dash}/>
                    <text x="${x}" y="${titleY}" text-anchor="middle" font-size="12" font-weight="600" fill="#183047">${escapeHtml(node.label)}</text>
                    ${sub}
                `;
            })
            .join('');

    const leftHtml = renderNodeList(leftNodes, leftPositions, leftW, leftHalfW);
    const rightHtml = renderNodeList(rightNodes, rightPositions, rightW, rightHalfW);

    let minX = leftCenterX - leftHalfW;
    let maxX = rightCenterX + rightHalfW;
    let minY = Math.min(...leftPositions.map(([, y]) => y - halfH), ...rightPositions.map(([, y]) => y - halfH));
    let maxY = Math.max(...leftPositions.map(([, y]) => y + halfH), ...rightPositions.map(([, y]) => y + halfH));

    enrichedLinks.forEach((link) => {
        for (let s = 0; s <= 12; s++) {
            const [px, py] = evalCurve(link, s / 12);
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
        }
        const [lx, ly] = link.labelPos;
        if (ly - 14 < minY) minY = ly - 14;
        if (ly + 14 > maxY) maxY = ly + 14;
    });

    const pad = 22;
    const vbX = Math.floor(minX - pad);
    const vbY = Math.floor(minY - pad);
    const vbW = Math.max(580, Math.ceil(maxX - minX + pad * 2));
    const vbH = Math.max(180, Math.ceil(maxY - minY + pad * 2));

    const svgHtml = `
        <svg class="graph-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="img" aria-label="${escapeHtml(ariaLabel)}">
            <defs>
                <marker id="bip-arrow-real" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                    <path d="M0 0.5L7 3.5L0 6.5Z" fill="#176b78"/>
                </marker>
                <marker id="bip-arrow-fict" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                    <path d="M0 0.5L7 3.5L0 6.5Z" fill="#8a6d3b"/>
                </marker>
            </defs>
            ${edgesHtml}
            ${leftHtml}
            ${rightHtml}
        </svg>
    `;

    return renderGraphContainer(svgHtml, vbW);
}

// =============================================================================
// Presentación de resultados: Transporte (Vogel y MODI)
// =============================================================================

function renderTransportMatrixHtml(origins, destinations, cellFn) {
    const head = destinations
        .map((d) => `<th class="${d.isFictitious ? 'cell-fictitious' : ''}">${escapeHtml(d.name)}</th>`)
        .join('');
    const rows = origins
        .map((o, i) => {
            const cells = destinations.map((d, j) => cellFn(i, j, o, d)).join('');
            return `<tr><th class="${o.isFictitious ? 'cell-fictitious' : ''}">${escapeHtml(o.name)}</th>${cells}</tr>`;
        })
        .join('');

    return `<div class="scroll"><table><thead><tr><th>Origen \\ Destino</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderTransportResults(result, cfg) {
    const isMin = result.objective === 'min';
    const objLabel = isMin ? 'Costo' : 'Beneficio';
    const impLabel = isMin ? 'Ahorro obtenido' : 'Mejora obtenida';
    const { summary, balanced, vogel, modi, constraints, routes } = result;
    const qtyUnit = cfg.qtyUnit;
    const costUnit = cfg.costUnit;

    const metricItems = [
        [`${objLabel} inicial (Vogel)`, `${costUnit} ${formatNumber(summary.initialObjective)}`],
        [`${objLabel} óptimo (MODI)`, `${costUnit} ${formatNumber(summary.optimalObjective)}`],
        [impLabel, `${costUnit} ${formatNumber(summary.improvement)}`],
        ['Cantidad realmente transportada', `${formatNumber(summary.realTransported)} ${qtyUnit}`],
        ['Demanda satisfecha', `${formatNumber(summary.demandSatisfiedPct)} %`],
        [
            `${objLabel} promedio por unidad`,
            summary.averageRealUnitCost === null
                ? 'No aplica'
                : `${costUnit} ${formatNumber(summary.averageRealUnitCost)} / ${qtyUnit}`
        ],
        ['Iteraciones de mejora (MODI)', String(summary.improvementIterations)],
        ['Estado de optimalidad', summary.optimalityStatus]
    ];

    if (summary.hasFictitiousPenalty) {
        metricItems.push([
            'Penalización ficticia (incluida en total)',
            `${costUnit} ${formatNumber(summary.fictitiousObjectiveValue)}`
        ]);
    }

    const metricsHtml = renderMetrics(metricItems);

    let altOptimaNote = '';
    if (summary.alternativeOptima.possible) {
        if (summary.alternativeOptima.confirmed) {
            const [ai, aj] = summary.alternativeOptima.sampleCell;
            altOptimaNote = `<p class="good"><strong>Solución óptima alternativa confirmada:</strong> la celda (${escapeHtml(balanced.origins[ai].name)}, ${escapeHtml(balanced.destinations[aj].name)}) tiene indicador 0 y permite redistribuir θ = ${formatNumber(summary.alternativeOptima.theta)} ${escapeHtml(qtyUnit)} obteniendo otra asignación distinta con el mismo valor óptimo.</p>`;
        } else {
            altOptimaNote = '<p class="muted">Nota: existen indicadores no básicos iguales a cero en una solución degenerada (θ = 0), por lo que no generan una asignación cuantitativa distinta en este paso.</p>';
        }
    }

    const graphHtml = renderBipartiteGraph({
        leftNodes: balanced.origins.map((o) => ({
            label: o.name,
            sublabel: `${o.isFictitious ? 'Ficticio · ' : ''}Oferta: ${formatNumber(o.supply)}`,
            isFictitious: o.isFictitious
        })),
        rightNodes: balanced.destinations.map((d) => ({
            label: d.name,
            sublabel: `${d.isFictitious ? 'Ficticio · ' : ''}Demanda: ${formatNumber(d.demand)}`,
            isFictitious: d.isFictitious
        })),
        links: routes.map((r) => ({
            from: r.originIndex,
            to: r.destIndex,
            label: `${formatNumber(r.quantity)} ${qtyUnit}`,
            isFictitious: r.isFictitious
        })),
        ariaLabel: 'Grafo bipartito de transporte'
    });

    const routeRows = routes.map((r) => [
        r.originFictitious ? `${r.origin} [Ficticio]` : r.origin,
        r.destFictitious ? `${r.destination} [Ficticio]` : r.destination,
        `${formatNumber(r.quantity)} ${qtyUnit}`,
        `${costUnit} ${formatNumber(r.unitCost)}`,
        `${costUnit} ${formatNumber(r.totalCost)}`
    ]);

    const routesTableHtml = routeRows.length
        ? renderTable(['Origen', 'Destino', 'Cantidad transportada', `${objLabel} unitario`, `${objLabel} total`], routeRows)
        : '<p class="muted">No hay rutas con asignación positiva.</p>';

    const messagesHtml = routes.length
        ? `<ul class="route-list">${routes.map((r) => {
            if (r.originFictitious) {
                return `<li><strong>Demanda insatisfecha:</strong> faltan ${formatNumber(r.quantity)} ${escapeHtml(qtyUnit)} por cubrir en <strong>${escapeHtml(r.destination)}</strong> (asignación ficticia, no transportada).</li>`;
            }
            if (r.destFictitious) {
                return `<li><strong>Oferta excedente:</strong> permanecen ${formatNumber(r.quantity)} ${escapeHtml(qtyUnit)} sin enviar en <strong>${escapeHtml(r.origin)}</strong> (asignación ficticia).</li>`;
            }
            return `<li>Transportar <strong>${formatNumber(r.quantity)} ${escapeHtml(qtyUnit)}</strong> desde <strong>${escapeHtml(r.origin)}</strong> hasta <strong>${escapeHtml(r.destination)}</strong>, con un ${objLabel.toLowerCase()} total de <strong>${escapeHtml(costUnit)} ${formatNumber(r.totalCost)}</strong>.</li>`;
        }).join('')}</ul>`
        : '';

    const finalMatrixHtml = renderTransportMatrixHtml(balanced.origins, balanced.destinations, (i, j) => {
        const qty = modi.alloc[i][j];
        const basic = modi.isBasic[i][j];
        if (qty > EPS) {
            return `<td class="cell-assigned">${formatNumber(qty)}</td>`;
        }
        if (basic) {
            return '<td class="cell-basic-zero">0 (B)</td>';
        }
        return '<td>0</td>';
    });

    // Apartados desplegables (cerrados por defecto)
    const balanceDetails = `
        <p>Oferta real total: <strong>${formatNumber(balanced.realSupplyTotal)} ${escapeHtml(qtyUnit)}</strong> · Demanda real total: <strong>${formatNumber(balanced.realDemandTotal)} ${escapeHtml(qtyUnit)}</strong>.</p>
        <p>${
            balanced.status === 'balanced'
                ? 'El problema estaba inicialmente balanceado.'
                : balanced.addedType === 'destination'
                    ? `Oferta excedente de ${formatNumber(balanced.difference)} ${escapeHtml(qtyUnit)}: se agregó un destino ficticio con costo/penalización unitaria ${escapeHtml(costUnit)} ${formatNumber(balanced.fictitiousUnitValue)}.`
                    : `Demanda insatisfecha de ${formatNumber(balanced.difference)} ${escapeHtml(qtyUnit)}: se agregó un origen ficticio con costo/penalización unitaria ${escapeHtml(costUnit)} ${formatNumber(balanced.fictitiousUnitValue)}.`
        }</p>
        ${renderTransportMatrixHtml(balanced.origins, balanced.destinations, (i, j, o, d) => {
            const cls = o.isFictitious || d.isFictitious ? ' class="cell-fictitious"' : '';
            return `<td${cls}>${formatNumber(balanced.costs[i][j])}</td>`;
        })}
    `;

    const vogelStepsHtml = vogel.iterations.map((step) => {
        const headerCols = balanced.destinations
            .map((d, j) => `<th class="${step.activeCols[j] ? '' : 'muted'}">${escapeHtml(d.name)}</th>`)
            .join('');
        const rowsHtml = balanced.origins
            .map((o, i) => {
                const cells = balanced.destinations
                    .map((_, j) => {
                        const isSel = step.cell[0] === i && step.cell[1] === j;
                        const active = step.activeRows[i] && step.activeCols[j];
                        const cls = isSel ? 'cell-assigned' : active ? '' : 'cell-covered';
                        return `<td class="${cls}">${formatNumber(balanced.costs[i][j])}</td>`;
                    })
                    .join('');
                const rowPen = step.rowPenalties[i] === null ? '—' : formatNumber(step.rowPenalties[i]);
                return `<tr><th>${escapeHtml(o.name)}</th>${cells}<td><strong>${rowPen}</strong></td><td>${formatNumber(step.remainingSupply[i])}</td></tr>`;
            })
            .join('');
        const colPenRow = balanced.destinations
            .map((_, j) => `<td><strong>${step.colPenalties[j] === null ? '—' : formatNumber(step.colPenalties[j])}</strong></td>`)
            .join('');
        const remDemRow = balanced.destinations
            .map((_, j) => `<td>${formatNumber(step.remainingDemand[j])}</td>`)
            .join('');

        return `
            <div class="step-card">
                <h4>Paso ${step.step} — ${escapeHtml(step.selectedLine)}${step.selectedPenalty !== null ? ` (Penalización: ${formatNumber(step.selectedPenalty)})` : ''}</h4>
                <p><strong>Criterio:</strong> ${escapeHtml(step.tieReason)} · <strong>Celda seleccionada:</strong> (${escapeHtml(balanced.origins[step.cell[0]].name)}, ${escapeHtml(balanced.destinations[step.cell[1]].name)}) · <strong>Cantidad asignada:</strong> ${formatNumber(step.quantity)} ${escapeHtml(qtyUnit)}</p>
                <div class="scroll">
                    <table>
                        <thead><tr><th>Matriz</th>${headerCols}<th>Pen. fila</th><th>Oferta rest.</th></tr></thead>
                        <tbody>
                            ${rowsHtml}
                            <tr><th>Pen. col.</th>${colPenRow}<td></td><td></td></tr>
                            <tr><th>Dem. rest.</th>${remDemRow}<td></td><td></td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }).join('') + (vogel.degeneracyAdded.length
        ? `<p class="muted">Degeneración resuelta: se añadieron ${vogel.degeneracyAdded.length} celdas básicas con valor 0 sin formar ciclos: ${vogel.degeneracyAdded.map(([i, j]) => `(${escapeHtml(balanced.origins[i].name)}, ${escapeHtml(balanced.destinations[j].name)})`).join(', ')}.</p>`
        : '');

    const potentialsHtml = modi.iterations.map((it) => `
        <div class="step-card">
            <h4>Iteración MODI ${it.iteration}</h4>
            <p><strong>Potenciales u<sub>i</sub>:</strong> ${it.u.map((val, i) => `${escapeHtml(balanced.origins[i].name)} = ${formatNumber(val)}`).join(' · ')}</p>
            <p><strong>Potenciales v<sub>j</sub>:</strong> ${it.v.map((val, j) => `${escapeHtml(balanced.destinations[j].name)} = ${formatNumber(val)}`).join(' · ')}</p>
        </div>
    `).join('');

    const indicatorsHtml = modi.iterations.map((it) => `
        <div class="step-card">
            <h4>Iteración MODI ${it.iteration} (${it.optimalReached ? 'Óptima: todos los indicadores ≤ 0' : 'Mejora disponible'})</h4>
            ${renderTransportMatrixHtml(balanced.origins, balanced.destinations, (i, j) => {
                if (it.isBasicBefore[i][j]) {
                    return `<td class="cell-basic-zero">B (${formatNumber(it.allocBefore[i][j])})</td>`;
                }
                const ind = it.indicators[i][j];
                const isEnter = it.enteringCell && it.enteringCell[0] === i && it.enteringCell[1] === j;
                const cls = isEnter ? 'cell-assigned' : ind > EPS ? 'cell-zero' : '';
                return `<td class="${cls}">${formatNumber(ind)}</td>`;
            })}
        </div>
    `).join('');

    const improvingModi = modi.iterations.filter((it) => !it.optimalReached);
    const loopsHtml = improvingModi.length
        ? improvingModi.map((it) => {
            const loopMap = new Map(it.loop.map((s) => [`${s.i},${s.j}`, s.sign]));
            const loopText = it.loop
                .map((s) => `(${escapeHtml(balanced.origins[s.i].name)}, ${escapeHtml(balanced.destinations[s.j].name)}) [${s.sign}]`)
                .join(' → ');

            return `
                <div class="step-card">
                    <h4>Iteración de mejora ${it.iteration}</h4>
                    <p><strong>Celda entrante:</strong> (${escapeHtml(balanced.origins[it.enteringCell[0]].name)}, ${escapeHtml(balanced.destinations[it.enteringCell[1]].name)}) · <strong>θ =</strong> ${formatNumber(it.theta)} · <strong>Celda saliente:</strong> (${escapeHtml(balanced.origins[it.leavingCell[0]].name)}, ${escapeHtml(balanced.destinations[it.leavingCell[1]].name)}) · <strong>Nuevo Z =</strong> ${escapeHtml(costUnit)} ${formatNumber(it.objectiveValue)}</p>
                    <p><strong>Circuito cerrado:</strong> ${loopText}</p>
                    ${renderTransportMatrixHtml(balanced.origins, balanced.destinations, (i, j) => {
                        const sign = loopMap.get(`${i},${j}`);
                        const qty = it.allocAfter[i][j];
                        const basic = it.isBasicAfter[i][j];
                        const signLabel = sign ? ` [${sign}]` : '';
                        const cls = qty > EPS ? 'cell-assigned' : basic ? 'cell-basic-zero' : '';
                        return `<td class="${cls}">${formatNumber(qty)}${basic && qty <= EPS ? ' (B)' : ''}${signLabel}</td>`;
                    })}
                </div>
            `;
        }).join('')
        : '<p>La solución inicial de Vogel ya cumplió el criterio de optimalidad de MODI en la primera comprobación (0 pivotes requeridos).</p>';

    const constraintsHtml = `
        <p><strong>Celdas básicas:</strong> ${constraints.basicCount} / ${constraints.expectedBasicCount} (m + n − 1) · <strong>No negatividad:</strong> ${constraints.nonNegative ? 'Cumplida' : 'Incumplida'}</p>
        ${renderTable(
            ['Restricción', 'Esperado', 'Asignado', 'Estado'],
            [
                ...constraints.rowChecks.map((c) => [`Oferta · ${c.name}`, formatNumber(c.expected), formatNumber(c.actual), c.ok ? 'Cumple' : 'Error']),
                ...constraints.colChecks.map((c) => [`Demanda · ${c.name}`, formatNumber(c.expected), formatNumber(c.actual), c.ok ? 'Cumple' : 'Error'])
            ]
        )}
    `;

    return `
        ${metricsHtml}
        ${altOptimaNote}
        <h3>Red óptima de distribución</h3>
        ${graphHtml}
        <h3>Rutas seleccionadas</h3>
        ${routesTableHtml}
        ${messagesHtml}
        <h3>Matriz final de asignaciones</h3>
        ${finalMatrixHtml}
        <p class="muted">Las celdas resaltadas en verde tienen asignación positiva; las marcadas como 0 (B) son celdas básicas con valor cero.</p>
        <details class="details-panel"><summary>Ver balanceo del problema</summary>${balanceDetails}</details>
        <details class="details-panel"><summary>Ver iteraciones de Vogel</summary>${vogelStepsHtml}</details>
        <details class="details-panel"><summary>Ver potenciales de MODI</summary>${potentialsHtml}</details>
        <details class="details-panel"><summary>Ver indicadores de optimalidad</summary>${indicatorsHtml}</details>
        <details class="details-panel"><summary>Ver circuitos cerrados de mejora</summary>${loopsHtml}</details>
        <details class="details-panel"><summary>Ver comprobación de restricciones</summary>${constraintsHtml}</details>
    `;
}

// =============================================================================
// Presentación de resultados: Asignación (Método húngaro)
// =============================================================================

function renderAssignmentMatrixHtml(resources, tasks, cellFn) {
    const head = tasks
        .map((t) => `<th class="${t.isFictitious ? 'cell-fictitious' : ''}">${escapeHtml(t.name)}</th>`)
        .join('');
    const rows = resources
        .map((r, i) => {
            const cells = tasks.map((t, j) => cellFn(i, j, r, t)).join('');
            return `<tr><th class="${r.isFictitious ? 'cell-fictitious' : ''}">${escapeHtml(r.name)}</th>${cells}</tr>`;
        })
        .join('');

    return `<div class="scroll"><table><thead><tr><th>Recurso \\ Tarea</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderAssignmentResults(result, cfg) {
    const { summary, balanced, solver, assignments, objective, variant } = result;
    const isMin = objective === 'min';
    const unit = cfg.unit;
    const isTimeUnit = /hora|minuto|día|dia|semana|mes|segundo/i.test(unit);
    const totalLabel = isMin
        ? (isTimeUnit ? 'Tiempo acumulado mínimo' : 'Costo óptimo total')
        : 'Beneficio óptimo total';

    const metricItems = [
        [totalLabel, `${formatNumber(summary.optimalValue)} ${unit}`],
        ['Asignaciones reales', `${summary.realAssignmentsCount} de ${summary.realTasksCount}`],
        ['Recursos utilizados', String(summary.usedResourcesCount)],
        ['Recursos sin asignar', String(summary.unassignedResources)],
        ['Tareas pendientes', String(summary.pendingTasks)],
        ['Estado de optimalidad', summary.optimalityStatus]
    ];

    if (summary.hasFictitiousPenalty) {
        metricItems.push(['Penalización ficticia', `${formatNumber(summary.fictitiousObjectiveValue)} ${unit}`]);
    }

    const metricsHtml = renderMetrics(metricItems);
    const timeNote = isTimeUnit
        ? '<p class="muted">Nota: la suma de tiempos individuales representa el esfuerzo acumulado total, no la duración total de calendario cuando los equipos trabajan en paralelo.</p>'
        : '';

    const graphHtml = renderBipartiteGraph({
        leftNodes: balanced.resources.map((r) => ({
            label: r.name,
            sublabel: r.isFictitious ? 'Ficticio' : '',
            isFictitious: r.isFictitious
        })),
        rightNodes: balanced.tasks.map((t) => ({
            label: t.name,
            sublabel: t.isFictitious ? 'Ficticio' : '',
            isFictitious: t.isFictitious
        })),
        links: assignments.map((a) => ({
            from: a.resourceIndex,
            to: a.taskIndex,
            label: `${formatNumber(a.value)} ${unit}`,
            isFictitious: a.isFictitious
        })),
        ariaLabel: 'Grafo bipartito de asignación'
    });

    const simpleRows = assignments.map((a) => [
        a.resourceFictitious ? `${a.resource} [Ficticio]` : a.resource,
        a.taskFictitious ? `${a.task} [Ficticio]` : a.task,
        `${formatNumber(a.value)} ${unit}`
    ]);

    const simpleTableHtml = renderTable(
        ['Recurso o equipo', 'Tarea o destino asignado', `Valor individual (${unit})`],
        simpleRows
    );

    const messagesHtml = `<ul class="route-list">${assignments.map((a) => {
        if (a.resourceFictitious) {
            return `<li><strong>Tarea pendiente:</strong> <strong>${escapeHtml(a.task)}</strong> queda sin recurso real asignado (${escapeHtml(a.resource)}).</li>`;
        }
        if (a.taskFictitious) {
            return `<li><strong>Recurso libre:</strong> <strong>${escapeHtml(a.resource)}</strong> queda sin tarea real asignada (${escapeHtml(a.task)}).</li>`;
        }
        return `<li>Asignar <strong>${escapeHtml(a.resource)}</strong> a <strong>${escapeHtml(a.task)}</strong>, con un valor de <strong>${formatNumber(a.value)} ${escapeHtml(unit)}</strong>.</li>`;
    }).join('')}</ul>`;

    const selectedSet = new Set(assignments.map((a) => `${a.resourceIndex},${a.taskIndex}`));
    const highlightedOriginalHtml = renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
        if (balanced.forbidden[i][j]) {
            return '<td class="cell-forbidden">Prohibida</td>';
        }
        const cls = selectedSet.has(`${i},${j}`) ? ' class="cell-assigned"' : '';
        return `<td${cls}>${formatNumber(balanced.values[i][j])}</td>`;
    });

    const binaryMatrixHtml = renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
        const v = solver.binaryMatrix[i][j];
        const cls = v === 1 ? ' class="cell-assigned"' : '';
        return `<td${cls}>${v}</td>`;
    });

    const balanceDetailHtml = balanced.status === 'balanced'
        ? `<p>La matriz ya era cuadrada de orden ${balanced.order} × ${balanced.order}; no se requirieron elementos ficticios.</p>`
        : `<p>Matriz rectangular (${balanced.realRows} × ${balanced.realCols}) completada a orden ${balanced.order} × ${balanced.order} añadiendo ${balanced.addedCount} ${balanced.addedType === 'tasks' ? 'tarea(s) ficticia(s)' : 'recurso(s) ficticio(s)'} con valor ${formatNumber(balanced.fictitiousValue)} ${escapeHtml(unit)}.</p>${highlightedOriginalHtml}`;

    let detailsHtml = `<details class="details-panel"><summary>Ver balanceo</summary>${balanceDetailHtml}</details>`;

    if (variant === 'classic') {
        const proc = solver.procedure;

        if (proc.maxTransform) {
            const maxHtml = `
                <p>Mayor valor permitido M = <strong>${formatNumber(proc.maxTransform.maxAllowedValue)}</strong>. Transformación: c'<sub>ij</sub> = M − c<sub>ij</sub>.</p>
                ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => (
                    balanced.forbidden[i][j]
                        ? '<td class="cell-forbidden">Prohibida</td>'
                        : `<td>${formatNumber(proc.maxTransform.transformedMatrix[i][j])}</td>`
                ))}
            `;
            detailsHtml += `<details class="details-panel"><summary>Ver transformación para maximización</summary>${maxHtml}</details>`;
        }

        const rowRedHtml = `
            <p><strong>Mínimos por fila:</strong> ${proc.rowReduction.rowMins.map((v, i) => `${escapeHtml(balanced.resources[i].name)}: ${formatNumber(v)}`).join(' · ')}</p>
            ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => (
                balanced.forbidden[i][j]
                    ? '<td class="cell-forbidden">Prohibida</td>'
                    : `<td class="${Math.abs(proc.rowReduction.matrix[i][j]) <= EPS ? 'cell-zero' : ''}">${formatNumber(proc.rowReduction.matrix[i][j])}</td>`
            ))}
        `;

        const colRedHtml = `
            <p><strong>Mínimos por columna:</strong> ${proc.colReduction.colMins.map((v, j) => `${escapeHtml(balanced.tasks[j].name)}: ${formatNumber(v)}`).join(' · ')}</p>
            ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => (
                balanced.forbidden[i][j]
                    ? '<td class="cell-forbidden">Prohibida</td>'
                    : `<td class="${Math.abs(proc.colReduction.matrix[i][j]) <= EPS ? 'cell-zero' : ''}">${formatNumber(proc.colReduction.matrix[i][j])}</td>`
            ))}
        `;

        const indepZerosHtml = proc.iterations.map((it) => `
            <div class="step-card">
                <h4>Iteración ${it.iteration} — Ceros independientes encontrados: ${it.matchCount} / ${balanced.order}</h4>
                ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
                    if (balanced.forbidden[i][j]) return '<td class="cell-forbidden">Prohibida</td>';
                    const isMatched = it.rowMatch[i] === j;
                    const isZero = it.zeroMatrix[i][j];
                    const cls = isMatched ? 'cell-assigned' : isZero ? 'cell-zero' : '';
                    return `<td class="${cls}">${formatNumber(it.matrixBeforeAdjust[i][j])}${isMatched ? ' ★' : ''}</td>`;
                })}
            </div>
        `).join('');

        const coverHtml = proc.iterations.map((it) => `
            <div class="step-card">
                <h4>Iteración ${it.iteration} — Líneas de cobertura mínima: ${it.cover.lineCount} / ${balanced.order}</h4>
                <p><strong>Filas cubiertas:</strong> ${it.cover.coveredRows.map((c, i) => (c ? escapeHtml(balanced.resources[i].name) : null)).filter(Boolean).join(', ') || 'Ninguna'} · <strong>Columnas cubiertas:</strong> ${it.cover.coveredCols.map((c, j) => (c ? escapeHtml(balanced.tasks[j].name) : null)).filter(Boolean).join(', ') || 'Ninguna'}</p>
                ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
                    if (balanced.forbidden[i][j]) return '<td class="cell-forbidden">Prohibida</td>';
                    const rCov = it.cover.coveredRows[i];
                    const cCov = it.cover.coveredCols[j];
                    const cls = rCov && cCov ? 'cell-covered-intersection' : (rCov || cCov) ? 'cell-covered' : (it.zeroMatrix[i][j] ? 'cell-zero' : '');
                    return `<td class="${cls}">${formatNumber(it.matrixBeforeAdjust[i][j])}</td>`;
                })}
            </div>
        `).join('');

        const adjustSteps = proc.iterations.filter((it) => !it.optimalReached);
        const adjustHtml = adjustSteps.length
            ? adjustSteps.map((it) => `
                <div class="step-card">
                    <h4>Ajuste ${it.iteration} (k = ${formatNumber(it.k)})</h4>
                    ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
                        if (balanced.forbidden[i][j]) return '<td class="cell-forbidden">Prohibida</td>';
                        const cls = Math.abs(it.matrixAfterAdjust[i][j]) <= EPS ? 'cell-zero' : '';
                        return `<td class="${cls}">${formatNumber(it.matrixAfterAdjust[i][j])}</td>`;
                    })}
                </div>
            `).join('')
            : '<p>No se requirieron ajustes adicionales tras la reducción inicial por filas y columnas.</p>';

        const check = solver.optimalityCheck;
        const optCheckHtml = `
            <p><strong>Factibilidad (1 por fila y columna, sin prohibidas):</strong> ${check.feasibility.allOk ? 'Cumple' : 'No cumple'}</p>
            <p><strong>Ceros en matriz reducida:</strong> ${check.reducedCheckOk ? 'Cumple (todos los elementos seleccionados son 0)' : 'No cumple'}</p>
            <p><strong>Valor óptimo calculado sobre matriz original:</strong> ${formatNumber(solver.optimalValue)} ${escapeHtml(unit)}</p>
        `;

        detailsHtml += `
            <details class="details-panel"><summary>Ver reducción por filas</summary>${rowRedHtml}</details>
            <details class="details-panel"><summary>Ver reducción por columnas</summary>${colRedHtml}</details>
            <details class="details-panel"><summary>Ver ceros independientes</summary>${indepZerosHtml}</details>
            <details class="details-panel"><summary>Ver cobertura mínima de ceros</summary>${coverHtml}</details>
            <details class="details-panel"><summary>Ver ajustes de la matriz</summary>${adjustHtml}</details>
            <details class="details-panel"><summary>Ver matriz binaria</summary>${binaryMatrixHtml}</details>
            <details class="details-panel"><summary>Ver comprobación de optimalidad</summary>${optCheckHtml}</details>
        `;
    } else {
        const proc = solver.procedure;
        const init = proc.initialState;

        const initLabelsHtml = `
            <p><strong>Etiquetas iniciales u<sub>i</sub>:</strong> ${init.u.map((val, i) => `${escapeHtml(balanced.resources[i].name)} = ${formatNumber(val)}`).join(' · ')}</p>
            <p><strong>Etiquetas iniciales v<sub>j</sub>:</strong> ${init.v.map((val, j) => `${escapeHtml(balanced.tasks[j].name)} = ${formatNumber(val)}`).join(' · ')}</p>
            <p>Emparejamiento inicial sobre celdas admisibles: <strong>${init.matchCount} / ${balanced.order}</strong>.</p>
        `;

        const admHtml = `
            <div class="step-card">
                <h4>Celdas admisibles iniciales (u<sub>i</sub> + v<sub>j</sub> = c<sub>ij</sub>)</h4>
                ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
                    if (balanced.forbidden[i][j]) return '<td class="cell-forbidden">Prohibida</td>';
                    const isMatched = init.rowMatch[i] === j;
                    const cls = isMatched ? 'cell-assigned' : init.admissible[i][j] ? 'cell-admissible' : '';
                    return `<td class="${cls}">${formatNumber(balanced.values[i][j])}${init.admissible[i][j] ? ' •' : ''}</td>`;
                })}
            </div>
        ` + proc.steps.filter((s) => s.type === 'adjust').map((s) => `
            <div class="step-card">
                <h4>Paso ${s.step} — Nuevas celdas admisibles tras ajuste δ = ${formatNumber(s.delta)}</h4>
                ${renderAssignmentMatrixHtml(balanced.resources, balanced.tasks, (i, j) => {
                    if (balanced.forbidden[i][j]) return '<td class="cell-forbidden">Prohibida</td>';
                    const cls = s.admissible[i][j] ? 'cell-admissible' : '';
                    return `<td class="${cls}">${formatNumber(balanced.values[i][j])}${s.admissible[i][j] ? ' •' : ''}</td>`;
                })}
            </div>
        `).join('');

        const stHtml = proc.steps.length
            ? proc.steps.map((s) => `
                <div class="step-card">
                    <h4>Paso ${s.step} (${s.type === 'augment' ? 'Camino aumentante' : 'Ajuste dual'}) — Fila inicial: ${escapeHtml(balanced.resources[s.startRow].name)}</h4>
                    <p><strong>Conjunto S (filas visitadas):</strong> ${s.S.map((i) => escapeHtml(balanced.resources[i].name)).join(', ')}</p>
                    <p><strong>Conjunto T (columnas visitadas):</strong> ${s.T.map((j) => escapeHtml(balanced.tasks[j].name)).join(', ') || 'Vacío'}</p>
                </div>
            `).join('')
            : '<p>El emparejamiento inicial sobre celdas admisibles ya fue completo.</p>';

        const adjustSteps = proc.steps.filter((s) => s.type === 'adjust');
        const deltaHtml = adjustSteps.length
            ? adjustSteps.map((s) => `
                <div class="step-card">
                    <h4>Paso ${s.step} — δ = ${formatNumber(s.delta)}</h4>
                    <p><strong>u<sub>i</sub> actualizadas:</strong> ${s.u.map((val, i) => `${escapeHtml(balanced.resources[i].name)} = ${formatNumber(val)}`).join(' · ')}</p>
                    <p><strong>v<sub>j</sub> actualizadas:</strong> ${s.v.map((val, j) => `${escapeHtml(balanced.tasks[j].name)} = ${formatNumber(val)}`).join(' · ')}</p>
                </div>
            `).join('')
            : '<p>No fue necesario realizar ajustes δ en las etiquetas duales.</p>';

        const augSteps = proc.steps.filter((s) => s.type === 'augment');
        const pathsHtml = augSteps.length
            ? augSteps.map((s) => `
                <div class="step-card">
                    <h4>Paso ${s.step} — Camino aumentante desde ${escapeHtml(balanced.resources[s.startRow].name)}</h4>
                    <p>${s.path.map((e) => `(${escapeHtml(balanced.resources[e.row].name)} → ${escapeHtml(balanced.tasks[e.col].name)})`).join(' ⇄ ')}</p>
                </div>
            `).join('')
            : '<p>No se requirieron caminos aumentantes adicionales tras el emparejamiento inicial.</p>';

        const assignProgHtml = augSteps.length
            ? augSteps.map((s) => `
                <div class="step-card">
                    <h4>Asignación tras paso ${s.step}</h4>
                    <p>${s.rowMatch.map((c, r) => (c >= 0 ? `${escapeHtml(balanced.resources[r].name)} → ${escapeHtml(balanced.tasks[c].name)}` : `${escapeHtml(balanced.resources[r].name)} → (sin asignar)`)).join(' · ')}</p>
                </div>
            `).join('')
            : '<p>Emparejamiento completo obtenido directamente en la fase inicial.</p>';

        const check = solver.optimalityCheck;
        const primalDualHtml = `
            <p><strong>Z primal (ΣΣ c<sub>ij</sub> X<sub>ij</sub>):</strong> ${formatNumber(check.zPrimal)} ${escapeHtml(unit)}</p>
            <p><strong>Z dual (Σu<sub>i</sub> + Σv<sub>j</sub>):</strong> ${formatNumber(check.zDual)} ${escapeHtml(unit)}</p>
            <p><strong>Igualdad primal-dual:</strong> ${check.primalDualEqual ? 'Cumple' : 'No cumple'}</p>
            <p><strong>Factibilidad primal:</strong> ${check.feasibility.allOk ? 'Cumple' : 'No cumple'} · <strong>Factibilidad dual:</strong> ${check.dualFeasible ? 'Cumple' : 'No cumple'} · <strong>Igualdad u<sub>i</sub> + v<sub>j</sub> = c<sub>ij</sub> en asignadas:</strong> ${check.complementarySlacknessOk ? 'Cumple' : 'No cumple'}</p>
        `;

        detailsHtml += `
            <details class="details-panel"><summary>Ver etiquetas iniciales</summary>${initLabelsHtml}</details>
            <details class="details-panel"><summary>Ver celdas admisibles</summary>${admHtml}</details>
            <details class="details-panel"><summary>Ver conjuntos S y T</summary>${stHtml}</details>
            <details class="details-panel"><summary>Ver ajustes δ</summary>${deltaHtml}</details>
            <details class="details-panel"><summary>Ver caminos alternantes</summary>${pathsHtml}</details>
            <details class="details-panel"><summary>Ver asignaciones sucesivas</summary>${assignProgHtml}</details>
            <details class="details-panel"><summary>Ver matriz binaria</summary>${binaryMatrixHtml}</details>
            <details class="details-panel"><summary>Ver comprobación primal y dual</summary>${primalDualHtml}</details>
        `;
    }

    return `
        ${metricsHtml}
        ${timeNote}
        <h3>Grafo bipartito de asignación</h3>
        ${graphHtml}
        <h3>Asignaciones óptimas</h3>
        ${simpleTableHtml}
        ${messagesHtml}
        <h3>Matriz original con asignaciones seleccionadas</h3>
        ${highlightedOriginalHtml}
        <h3>Matriz binaria X<sub>ij</sub></h3>
        ${binaryMatrixHtml}
        ${detailsHtml}
    `;
}

// =============================================================================
// Eventos e inicialización
// =============================================================================

function clearCurrentMatrix() {
    if (currentMode === MODES.TRANSPORT) {
        syncTransportStateFromDom();
        transportState.origins.forEach((o) => { o.supply = ''; });
        transportState.destinations.forEach((d) => { d.demand = ''; });
        transportState.costs = transportState.costs.map((row) => row.map(() => ''));
        renderTransportEditor();
        $('out').innerHTML = '';
    } else if (currentMode === MODES.ASSIGNMENT) {
        syncAssignmentStateFromDom();
        assignmentState.matrix = assignmentState.matrix.map((row) =>
            row.map(() => ({ value: '', forbidden: false }))
        );
        renderAssignmentEditor();
        $('out').innerHTML = '';
    }
}

function startNewExercise() {
    if (!window.confirm(`¿Eliminar los datos actuales del módulo «${TAB_NAMES[currentMode]}» e iniciar un ejercicio nuevo?`)) {
        return;
    }

    if (currentMode === MODES.TRANSPORT) {
        transportState = createEmptyTransportState();
        renderTransportEditor();
    } else if (currentMode === MODES.ASSIGNMENT) {
        assignmentState = createEmptyAssignmentState();
        renderAssignmentEditor();
    } else {
        newExerciseModes.add(currentMode);
        const rows = Array.from({ length: 3 }, () => new Array(TAB_HEADERS[currentMode].length).fill(''));
        const draft = { rows };
        if (currentMode === MODES.CRASHING) draft.target = '';
        if (currentMode === MODES.MST) draft.nodes = '';
        tableDrafts.set(currentMode, draft);
        switchTab(currentMode);
    }

    $('out').innerHTML = '';
}

function handleSolve() {
    try {
        let bodyHtml;

        if (currentMode === MODES.TRANSPORT) {
            syncTransportStateFromDom();
            const result = window.OptiRedTransport.solveTransport({
                origins: transportState.origins,
                destinations: transportState.destinations,
                costs: transportState.costs,
                objective: transportState.objective,
                fictitiousPenalty: transportState.fictitiousPenalty,
                requireFullRealDemand: transportState.requireFullRealDemand
            });
            bodyHtml = renderTransportResults(result, transportState);
        } else if (currentMode === MODES.ASSIGNMENT) {
            syncAssignmentStateFromDom();
            const result = window.OptiRedAssignment.solveAssignment({
                resources: assignmentState.resources,
                tasks: assignmentState.tasks,
                matrix: assignmentState.matrix,
                objective: assignmentState.objective,
                variant: assignmentState.variant,
                fictitiousPenalty: assignmentState.fictitiousPenalty,
                requireAllRealTasks: assignmentState.requireAllRealTasks
            });
            bodyHtml = renderAssignmentResults(result, assignmentState);
        } else {
            const rows = readInputRows();

            if (currentMode === MODES.MST) {
                bodyHtml = solveMst(rows);
            } else {
                const activities = parseActivities(rows);
                bodyHtml = currentMode === MODES.CRASHING
                    ? solveCrashing(activities, parseNonNegativeNumber($('target').value))
                    : renderScheduleResult(activities, computeSchedule(activities));

                if (currentMode === MODES.PERT) {
                    const pertTable = renderTable(
                        ['Act.', 'a', 'm', 'b', 'Tiempo esperado'],
                        activities.map((act) => [act.id, ...act.v, formatNumber(act.d)])
                    );
                    bodyHtml = pertTable + bodyHtml;
                }
            }
        }

        $('out').innerHTML = `<section><h2>Resultados calculados</h2>${bodyHtml}</section>`;
    } catch (error) {
        $('out').innerHTML = `<p class="err">${escapeHtml(error.message)}</p>`;
    }
}

$('add').addEventListener('click', () => addRow());
$('new-exercise').addEventListener('click', startNewExercise);
if ($('clear')) {
    $('clear').addEventListener('click', clearCurrentMatrix);
}
$('reset').addEventListener('click', () => switchTab(currentMode, { resetData: true }));
$('solve').addEventListener('click', handleSolve);
$('print').addEventListener('click', () => window.print());

document.addEventListener('click', (event) => {
    const viewButton = event.target.closest('[data-view]');
    if (viewButton) {
        showPlatformView(viewButton.dataset.view);
        if (window.innerWidth <= 680) {
            $('sidebar').classList.remove('mobile-open');
            $('sidebar-backdrop').classList.remove('visible');
        }
        return;
    }

    const modeButton = event.target.closest('[data-tab]');
    if (modeButton) {
        if (currentMode === MODES.TRANSPORT) syncTransportStateFromDom();
        if (currentMode === MODES.ASSIGNMENT) syncAssignmentStateFromDom();
        switchTab(Number(modeButton.dataset.tab));
        if (window.innerWidth <= 680) {
            $('sidebar').classList.remove('mobile-open');
            $('sidebar-backdrop').classList.remove('visible');
        }
    }
});

$('enter-platform').addEventListener('click', () => showPlatformView('home'));
$('sidebar-collapse').addEventListener('click', () => {
    const shell = $('app-shell');
    let collapsed;
    if (window.innerWidth <= 900) {
        shell.classList.remove('sidebar-collapsed');
        const expanded = shell.classList.toggle('sidebar-expanded');
        collapsed = !expanded;
    } else {
        shell.classList.remove('sidebar-expanded');
        collapsed = shell.classList.toggle('sidebar-collapsed');
    }
    $('sidebar-collapse').setAttribute('aria-label', collapsed ? 'Expandir menú' : 'Contraer menú');
    $('sidebar-collapse').title = collapsed ? 'Expandir menú' : 'Contraer menú';
});
$('sidebar-open').addEventListener('click', () => {
    $('sidebar').classList.add('mobile-open');
    $('sidebar-backdrop').classList.add('visible');
});
$('sidebar-backdrop').addEventListener('click', () => {
    $('sidebar').classList.remove('mobile-open');
    $('sidebar-backdrop').classList.remove('visible');
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        $('sidebar').classList.remove('mobile-open');
        $('sidebar-backdrop').classList.remove('visible');
    }
});

$('inputs').addEventListener('click', (event) => {
    const removeBtn = event.target.closest('[data-remove-row]');
    if (removeBtn) {
        removeBtn.closest('tr').remove();
        return;
    }

    if (currentMode === MODES.TRANSPORT) {
        const addRowBtn = event.target.closest('[data-t-add-row]');
        const addColBtn = event.target.closest('[data-t-add-col]');
        const delRowBtn = event.target.closest('[data-t-del-row]');
        const delColBtn = event.target.closest('[data-t-del-col]');

        if (addRowBtn) {
            syncTransportStateFromDom();
            transportState.origins.push({ name: `O${transportState.origins.length + 1}`, supply: '' });
            transportState.costs.push(new Array(transportState.destinations.length).fill(''));
            renderTransportEditor();
        } else if (addColBtn) {
            syncTransportStateFromDom();
            transportState.destinations.push({ name: `D${transportState.destinations.length + 1}`, demand: '' });
            transportState.costs.forEach((row) => row.push(''));
            renderTransportEditor();
        } else if (delRowBtn) {
            syncTransportStateFromDom();
            if (transportState.origins.length <= 1) {
                $('out').innerHTML = '<p class="err">Debe conservar al menos un origen.</p>';
                return;
            }
            const idx = Number(delRowBtn.dataset.tDelRow);
            transportState.origins.splice(idx, 1);
            transportState.costs.splice(idx, 1);
            renderTransportEditor();
        } else if (delColBtn) {
            syncTransportStateFromDom();
            if (transportState.destinations.length <= 1) {
                $('out').innerHTML = '<p class="err">Debe conservar al menos un destino.</p>';
                return;
            }
            const idx = Number(delColBtn.dataset.tDelCol);
            transportState.destinations.splice(idx, 1);
            transportState.costs.forEach((row) => row.splice(idx, 1));
            renderTransportEditor();
        }
        return;
    }

    if (currentMode === MODES.ASSIGNMENT) {
        const addRowBtn = event.target.closest('[data-a-add-row]');
        const addColBtn = event.target.closest('[data-a-add-col]');
        const delRowBtn = event.target.closest('[data-a-del-row]');
        const delColBtn = event.target.closest('[data-a-del-col]');
        const forbidBtn = event.target.closest('[data-a-toggle-forbid]');

        if (addRowBtn) {
            syncAssignmentStateFromDom();
            assignmentState.resources.push(`R${assignmentState.resources.length + 1}`);
            assignmentState.matrix.push(
                Array.from({ length: assignmentState.tasks.length }, () => ({ value: '', forbidden: false }))
            );
            renderAssignmentEditor();
        } else if (addColBtn) {
            syncAssignmentStateFromDom();
            assignmentState.tasks.push(`T${assignmentState.tasks.length + 1}`);
            assignmentState.matrix.forEach((row) => row.push({ value: '', forbidden: false }));
            renderAssignmentEditor();
        } else if (delRowBtn) {
            syncAssignmentStateFromDom();
            if (assignmentState.resources.length <= 1) {
                $('out').innerHTML = '<p class="err">Debe conservar al menos un recurso.</p>';
                return;
            }
            const idx = Number(delRowBtn.dataset.aDelRow);
            assignmentState.resources.splice(idx, 1);
            assignmentState.matrix.splice(idx, 1);
            renderAssignmentEditor();
        } else if (delColBtn) {
            syncAssignmentStateFromDom();
            if (assignmentState.tasks.length <= 1) {
                $('out').innerHTML = '<p class="err">Debe conservar al menos una tarea.</p>';
                return;
            }
            const idx = Number(delColBtn.dataset.aDelCol);
            assignmentState.tasks.splice(idx, 1);
            assignmentState.matrix.forEach((row) => row.splice(idx, 1));
            renderAssignmentEditor();
        } else if (forbidBtn) {
            syncAssignmentStateFromDom();
            const [r, c] = forbidBtn.dataset.aToggleForbid.split(',').map(Number);
            const cell = assignmentState.matrix[r][c];
            cell.forbidden = !cell.forbidden;
            renderAssignmentEditor();
        }
    }
});

$('out').addEventListener('click', (event) => {
    const button = event.target.closest('[data-zoom-action]');
    if (!button) {
        return;
    }

    const box = button.closest('.graph-box');
    if (!box) {
        return;
    }

    const currentZoom = Number(box.dataset.zoom || 1);
    const action = button.dataset.zoomAction;
    const nextZoom = action === 'reset'
        ? 1
        : Math.min(2, Math.max(0.5, Number((currentZoom + (action === 'in' ? 0.2 : -0.2)).toFixed(2))));

    box.dataset.zoom = String(nextZoom);
    box.style.setProperty('--zoom', String(nextZoom));
    const resetBtn = box.querySelector('.zoom-reset');
    if (resetBtn) {
        resetBtn.textContent = `${Math.round(nextZoom * 100)}%`;
    }
});

switchTab(MODES.TRANSPORT);
showPlatformView('presentation');
