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
    MST: 3
};

const TAB_NAMES = [
    'CPM',
    'PERT',
    'Compresión de costos',
    'Árbol de expansión mínima'
];

const TAB_HEADERS = [
    ['Actividad', 'Descripción', 'Predecesoras', 'Duración'],
    ['Actividad', 'Descripción', 'Predecesoras', 'Optimista (a)', 'Probable (m)', 'Pesimista (b)'],
    ['Actividad', 'Descripción', 'Predecesoras', 'Normal', 'Mínimo', 'Costo normal (Bs)', 'Costo acelerado (Bs)'],
    ['Origen', 'Destino', 'Costo (Bs/año)']
];

const TAB_DESCRIPTIONS = [
    'Calcula tiempos tempranos y tardíos, holguras y duración determinista.',
    'Calcula tiempos esperados con (a + 4m + b)/6 y analiza la ruta crítica.',
    'Busca la combinación de reducciones enteras que cumple el plazo al menor costo directo adicional.',
    'Selecciona enlaces por Kruskal, evitando ciclos. Introduce cada enlace bidireccional una sola vez.'
];

const EPS = 1e-7;
const MAX_CRASH_COMBINATIONS = 500000;

let currentMode = MODES.CPM;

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

function switchTab(mode) {
    currentMode = mode;

    $('tabs').innerHTML = TAB_NAMES
        .map((name, index) => `<button class="${mode === index ? 'active' : ''}" data-tab="${index}">${name}</button>`)
        .join('');

    $('heading').textContent = TAB_NAMES[mode];
    $('desc').textContent = TAB_DESCRIPTIONS[mode];

    const extraControl = mode === MODES.CRASHING
        ? '<label>Plazo objetivo (días): <input id="target" type="number" min="0" step="1" value="30"></label>'
        : mode === MODES.MST
            ? '<label>Nodos (separados por coma): <input id="nodes" class="nodes-input" value="B,C,D,E,F,G"></label>'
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

    getInitialRows(mode).forEach(addRow);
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
// Eventos e inicialización
// =============================================================================

function handleSolve() {
    try {
        const rows = readInputRows();
        let bodyHtml;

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

        $('out').innerHTML = `<section><h2>Resultados calculados</h2>${bodyHtml}</section>`;
    } catch (error) {
        $('out').innerHTML = `<p class="err">${escapeHtml(error.message)}</p>`;
    }
}

$('add').addEventListener('click', () => addRow());
$('reset').addEventListener('click', () => switchTab(currentMode));
$('solve').addEventListener('click', handleSolve);
$('print').addEventListener('click', () => window.print());

$('tabs').addEventListener('click', (event) => {
    const button = event.target.closest('[data-tab]');
    if (button) {
        switchTab(Number(button.dataset.tab));
    }
});

$('inputs').addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-row]');
    if (button) {
        button.closest('tr').remove();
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

switchTab(MODES.CPM);
