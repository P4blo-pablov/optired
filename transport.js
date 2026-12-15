(function (root) {
    'use strict';

    const EPS = 1e-7;
    const MAX_MODI_ITERATIONS = 200;

    function cloneMatrix(matrix) {
        return matrix.map((row) => [...row]);
    }

    function normalizeKey(name) {
        return String(name ?? '').trim().toUpperCase();
    }

    function nearlyEqual(a, b) {
        return Math.abs(a - b) <= EPS;
    }

    function validateInput(input) {
        if (!input || !Array.isArray(input.origins) || !Array.isArray(input.destinations) || !Array.isArray(input.costs)) {
            throw new Error('Estructura de datos de transporte incompleta.');
        }
        if (input.origins.length < 1 || input.destinations.length < 1) {
            throw new Error('Debe ingresar al menos un origen y un destino.');
        }
        if (input.costs.length !== input.origins.length) {
            throw new Error('La matriz de costos no coincide con la cantidad de orígenes.');
        }

        const objective = input.objective === 'max' ? 'max' : 'min';
        const penalty = input.fictitiousPenalty === undefined || input.fictitiousPenalty === ''
            ? 0
            : Number(input.fictitiousPenalty);

        if (!Number.isFinite(penalty) || penalty < 0) {
            throw new Error('La penalización ficticia debe ser un número finito no negativo.');
        }

        const originKeys = new Set();
        const origins = input.origins.map((item) => {
            const name = String(item.name ?? '').trim();
            const key = normalizeKey(name);
            if (!name) {
                throw new Error('Todos los orígenes deben tener un nombre.');
            }
            if (originKeys.has(key)) {
                throw new Error(`Nombre de origen duplicado: "${name}".`);
            }
            originKeys.add(key);

            const supply = Number(item.supply);
            if (item.supply === '' || item.supply === null || item.supply === undefined || !Number.isFinite(supply) || supply < 0) {
                throw new Error(`Oferta inválida en el origen "${name}". Ingrese un número no negativo.`);
            }
            return { name, supply, isFictitious: false };
        });

        const destKeys = new Set();
        const destinations = input.destinations.map((item) => {
            const name = String(item.name ?? '').trim();
            const key = normalizeKey(name);
            if (!name) {
                throw new Error('Todos los destinos deben tener un nombre.');
            }
            if (destKeys.has(key)) {
                throw new Error(`Nombre de destino duplicado: "${name}".`);
            }
            destKeys.add(key);

            const demand = Number(item.demand);
            if (item.demand === '' || item.demand === null || item.demand === undefined || !Number.isFinite(demand) || demand < 0) {
                throw new Error(`Demanda inválida en el destino "${name}". Ingrese un número no negativo.`);
            }
            return { name, demand, isFictitious: false };
        });

        const costs = input.costs.map((row, i) => {
            if (!Array.isArray(row) || row.length !== destinations.length) {
                throw new Error(`La fila "${origins[i].name}" está incompleta.`);
            }
            return row.map((rawVal, j) => {
                if (rawVal === '' || rawVal === null || rawVal === undefined) {
                    throw new Error(`Celda vacía en (${origins[i].name}, ${destinations[j].name}).`);
                }
                const val = Number(rawVal);
                if (!Number.isFinite(val)) {
                    throw new Error(`Valor no numérico o infinito en (${origins[i].name}, ${destinations[j].name}).`);
                }
                return val;
            });
        });

        return {
            origins,
            destinations,
            costs,
            objective,
            fictitiousPenalty: penalty,
            requireFullRealDemand: Boolean(input.requireFullRealDemand)
        };
    }

    function balanceProblem(data) {
        const realSupplyTotal = data.origins.reduce((sum, o) => sum + o.supply, 0);
        const realDemandTotal = data.destinations.reduce((sum, d) => sum + d.demand, 0);
        const diff = realSupplyTotal - realDemandTotal;
        const fictitiousUnitValue = data.objective === 'min'
            ? data.fictitiousPenalty
            : -data.fictitiousPenalty;

        const origins = data.origins.map((o) => ({ ...o }));
        const destinations = data.destinations.map((d) => ({ ...d }));
        const costs = cloneMatrix(data.costs);

        let status = 'balanced';
        let addedType = null;
        let difference = 0;

        if (diff > EPS) {
            status = 'excess_supply';
            addedType = 'destination';
            difference = diff;
            destinations.push({
                name: 'Destino ficticio (excedente)',
                demand: diff,
                isFictitious: true
            });
            for (let i = 0; i < origins.length; i++) {
                costs[i].push(fictitiousUnitValue);
            }
        } else if (diff < -EPS) {
            difference = -diff;
            if (data.requireFullRealDemand) {
                throw new Error(
                    `El modelo original es infactible: la oferta total (${realSupplyTotal}) es menor que la demanda real exigida (${realDemandTotal}).`
                );
            }
            status = 'excess_demand';
            addedType = 'origin';
            origins.push({
                name: 'Origen ficticio (déficit)',
                supply: difference,
                isFictitious: true
            });
            costs.push(new Array(destinations.length).fill(fictitiousUnitValue));
        }

        return {
            origins,
            destinations,
            costs,
            realSupplyTotal,
            realDemandTotal,
            balancedTotal: Math.max(realSupplyTotal, realDemandTotal),
            status,
            addedType,
            difference,
            fictitiousUnitValue
        };
    }

    function computeLineStats(costs, activeRows, activeCols, remSupply, remDemand, objective, isRow, fixedIdx) {
        const candidates = [];
        const limit = isRow ? activeCols.length : activeRows.length;

        for (let k = 0; k < limit; k++) {
            const active = isRow ? activeCols[k] : activeRows[k];
            if (!active) {
                continue;
            }
            const i = isRow ? fixedIdx : k;
            const j = isRow ? k : fixedIdx;
            const qty = Math.min(remSupply[i], remDemand[j]);
            candidates.push({ i, j, cost: costs[i][j], qty });
        }

        if (!candidates.length) {
            return null;
        }

        const isMin = objective === 'min';
        const sortedByCost = [...candidates].sort((a, b) => {
            const costDiff = isMin ? a.cost - b.cost : b.cost - a.cost;
            if (!nearlyEqual(costDiff, 0)) {
                return costDiff;
            }
            const qtyDiff = b.qty - a.qty;
            if (!nearlyEqual(qtyDiff, 0)) {
                return qtyDiff;
            }
            return a.i !== b.i ? a.i - b.i : a.j - b.j;
        });

        const best = sortedByCost[0];
        const penalty = sortedByCost.length >= 2
            ? Math.abs(sortedByCost[1].cost - sortedByCost[0].cost)
            : 0;

        return {
            isRow,
            index: fixedIdx,
            penalty,
            bestCell: best
        };
    }

    function pickWinningLine(lines, objective) {
        const isMin = objective === 'min';
        let best = lines[0];
        let tieReason = 'Única mayor penalización';

        for (let idx = 1; idx < lines.length; idx++) {
            const cur = lines[idx];
            if (cur.penalty > best.penalty + EPS) {
                best = cur;
                tieReason = 'Única mayor penalización';
                continue;
            }
            if (nearlyEqual(cur.penalty, best.penalty)) {
                const curCost = cur.bestCell.cost;
                const bestCost = best.bestCell.cost;
                const betterCost = isMin ? curCost < bestCost - EPS : curCost > bestCost + EPS;
                const worseCost = isMin ? curCost > bestCost + EPS : curCost < bestCost - EPS;

                if (betterCost) {
                    best = cur;
                    tieReason = isMin
                        ? 'Empate en penalización resuelto por menor costo candidato'
                        : 'Empate en penalización resuelto por mayor beneficio candidato';
                    continue;
                }
                if (!worseCost) {
                    if (cur.bestCell.qty > best.bestCell.qty + EPS) {
                        best = cur;
                        tieReason = 'Empate en penalización y costo/beneficio resuelto por mayor cantidad asignable';
                        continue;
                    }
                    if (nearlyEqual(cur.bestCell.qty, best.bestCell.qty)) {
                        // Orden original: mantener la línea ya elegida si viene antes
                        tieReason = 'Empate múltiple resuelto por orden original de filas y columnas';
                        continue;
                    }
                    tieReason = 'Empate en penalización y costo/beneficio resuelto por mayor cantidad asignable';
                } else {
                    tieReason = isMin
                        ? 'Empate en penalización resuelto por menor costo candidato'
                        : 'Empate en penalización resuelto por mayor beneficio candidato';
                }
            }
        }

        return { winner: best, tieReason };
    }

    function solveVogel(balanced, objective) {
        const m = balanced.origins.length;
        const n = balanced.destinations.length;
        const costs = balanced.costs;
        const remSupply = balanced.origins.map((o) => o.supply);
        const remDemand = balanced.destinations.map((d) => d.demand);
        const activeRows = new Array(m).fill(true);
        const activeCols = new Array(n).fill(true);
        const alloc = Array.from({ length: m }, () => new Array(n).fill(0));
        const isBasic = Array.from({ length: m }, () => new Array(n).fill(false));
        const iterations = [];

        let activeRowCount = m;
        let activeColCount = n;

        while (activeRowCount > 1 && activeColCount > 1) {
            const rowPenalties = new Array(m).fill(null);
            const colPenalties = new Array(n).fill(null);
            const candidateLines = [];

            for (let i = 0; i < m; i++) {
                if (!activeRows[i]) {
                    continue;
                }
                const stat = computeLineStats(costs, activeRows, activeCols, remSupply, remDemand, objective, true, i);
                if (stat) {
                    rowPenalties[i] = stat.penalty;
                    candidateLines.push(stat);
                }
            }

            for (let j = 0; j < n; j++) {
                if (!activeCols[j]) {
                    continue;
                }
                const stat = computeLineStats(costs, activeRows, activeCols, remSupply, remDemand, objective, false, j);
                if (stat) {
                    colPenalties[j] = stat.penalty;
                    candidateLines.push(stat);
                }
            }

            if (!candidateLines.length) {
                break;
            }

            const { winner, tieReason } = pickWinningLine(candidateLines, objective);
            const { i: selI, j: selJ } = winner.bestCell;
            const qty = Math.min(remSupply[selI], remDemand[selJ]);

            const snapshotActiveRows = [...activeRows];
            const snapshotActiveCols = [...activeCols];

            alloc[selI][selJ] += qty;
            isBasic[selI][selJ] = true;
            remSupply[selI] = Math.max(0, remSupply[selI] - qty);
            remDemand[selJ] = Math.max(0, remDemand[selJ] - qty);

            if (remSupply[selI] <= EPS) {
                remSupply[selI] = 0;
                activeRows[selI] = false;
                activeRowCount--;
            }
            if (remDemand[selJ] <= EPS) {
                remDemand[selJ] = 0;
                activeCols[selJ] = false;
                activeColCount--;
            }

            iterations.push({
                step: iterations.length + 1,
                directCompletion: false,
                activeRows: snapshotActiveRows,
                activeCols: snapshotActiveCols,
                rowPenalties,
                colPenalties,
                selectedLine: winner.isRow
                    ? `Fila: ${balanced.origins[winner.index].name}`
                    : `Columna: ${balanced.destinations[winner.index].name}`,
                selectedPenalty: winner.penalty,
                tieReason,
                cell: [selI, selJ],
                quantity: qty,
                remainingSupply: [...remSupply],
                remainingDemand: [...remDemand]
            });
        }

        // Paso 9: completar directamente cuando queda una sola fila o columna activa
        if (activeRowCount >= 1 && activeColCount >= 1) {
            const remainingPairs = [];
            for (let i = 0; i < m; i++) {
                if (!activeRows[i]) {
                    continue;
                }
                for (let j = 0; j < n; j++) {
                    if (!activeCols[j]) {
                        continue;
                    }
                    remainingPairs.push({ i, j, cost: costs[i][j] });
                }
            }

            remainingPairs.sort((a, b) => {
                const diff = objective === 'min' ? a.cost - b.cost : b.cost - a.cost;
                return !nearlyEqual(diff, 0) ? diff : (a.i !== b.i ? a.i - b.i : a.j - b.j);
            });

            for (const pair of remainingPairs) {
                const { i, j } = pair;
                if (!activeRows[i] || !activeCols[j]) {
                    continue;
                }
                const snapshotActiveRows = [...activeRows];
                const snapshotActiveCols = [...activeCols];
                const qty = Math.min(remSupply[i], remDemand[j]);

                alloc[i][j] += qty;
                isBasic[i][j] = true;
                remSupply[i] = Math.max(0, remSupply[i] - qty);
                remDemand[j] = Math.max(0, remDemand[j] - qty);

                if (remSupply[i] <= EPS) {
                    remSupply[i] = 0;
                    activeRows[i] = false;
                    activeRowCount--;
                }
                if (remDemand[j] <= EPS) {
                    remDemand[j] = 0;
                    activeCols[j] = false;
                    activeColCount--;
                }

                iterations.push({
                    step: iterations.length + 1,
                    directCompletion: true,
                    activeRows: snapshotActiveRows,
                    activeCols: snapshotActiveCols,
                    rowPenalties: new Array(m).fill(null),
                    colPenalties: new Array(n).fill(null),
                    selectedLine: 'Asignación directa (última línea activa)',
                    selectedPenalty: null,
                    tieReason: 'Única fila o columna activa restante',
                    cell: [i, j],
                    quantity: qty,
                    remainingSupply: [...remSupply],
                    remainingDemand: [...remDemand]
                });
            }
        }

        const degeneracyAdded = ensureNonDegenerateBasis(isBasic, costs, objective, m, n);
        const initialObjective = computeObjectiveValue(costs, alloc);

        return {
            alloc,
            isBasic,
            iterations,
            degeneracyAdded,
            initialObjective
        };
    }

    function ensureNonDegenerateBasis(isBasic, costs, objective, m, n) {
        const parent = Array.from({ length: m + n }, (_, idx) => idx);
        const find = (x) => {
            while (parent[x] !== x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        };
        const union = (a, b) => {
            const ra = find(a);
            const rb = find(b);
            if (ra !== rb) {
                parent[ra] = rb;
                return true;
            }
            return false;
        };

        let basicCount = 0;
        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (isBasic[i][j]) {
                    basicCount++;
                    union(i, m + j);
                }
            }
        }

        const added = [];
        if (basicCount < m + n - 1) {
            const candidates = [];
            for (let i = 0; i < m; i++) {
                for (let j = 0; j < n; j++) {
                    if (!isBasic[i][j]) {
                        candidates.push({ i, j, cost: costs[i][j] });
                    }
                }
            }
            candidates.sort((a, b) => {
                const diff = objective === 'min' ? a.cost - b.cost : b.cost - a.cost;
                return !nearlyEqual(diff, 0) ? diff : (a.i !== b.i ? a.i - b.i : a.j - b.j);
            });

            for (const cand of candidates) {
                if (basicCount >= m + n - 1) {
                    break;
                }
                if (union(cand.i, m + cand.j)) {
                    isBasic[cand.i][cand.j] = true;
                    basicCount++;
                    added.push([cand.i, cand.j]);
                }
            }
        }

        return added;
    }

    function computeObjectiveValue(costs, alloc) {
        let total = 0;
        for (let i = 0; i < costs.length; i++) {
            for (let j = 0; j < costs[i].length; j++) {
                total += costs[i][j] * alloc[i][j];
            }
        }
        return total;
    }

    function computeModiPotentials(costs, isBasic, m, n) {
        const u = new Array(m).fill(null);
        const v = new Array(n).fill(null);
        const rowAdj = Array.from({ length: m }, () => []);
        const colAdj = Array.from({ length: n }, () => []);

        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (isBasic[i][j]) {
                    rowAdj[i].push(j);
                    colAdj[j].push(i);
                }
            }
        }

        u[0] = 0;
        const queue = [{ isRow: true, index: 0 }];

        while (queue.length > 0) {
            const node = queue.shift();
            if (node.isRow) {
                const i = node.index;
                for (const j of rowAdj[i]) {
                    if (v[j] === null) {
                        v[j] = costs[i][j] - u[i];
                        queue.push({ isRow: false, index: j });
                    }
                }
            } else {
                const j = node.index;
                for (const i of colAdj[j]) {
                    if (u[i] === null) {
                        u[i] = costs[i][j] - v[j];
                        queue.push({ isRow: true, index: i });
                    }
                }
            }
        }

        // Respaldo ante componentes desconectadas (no debería ocurrir con base m+n-1)
        for (let startI = 0; startI < m; startI++) {
            if (u[startI] !== null) {
                continue;
            }
            u[startI] = 0;
            const q = [{ isRow: true, index: startI }];
            while (q.length > 0) {
                const node = q.shift();
                if (node.isRow) {
                    for (const j of rowAdj[node.index]) {
                        if (v[j] === null) {
                            v[j] = costs[node.index][j] - u[node.index];
                            q.push({ isRow: false, index: j });
                        }
                    }
                } else {
                    for (const i of colAdj[node.index]) {
                        if (u[i] === null) {
                            u[i] = costs[i][node.index] - v[node.index];
                            q.push({ isRow: true, index: i });
                        }
                    }
                }
            }
        }

        return { u, v };
    }

    function findClosedLoop(isBasic, enterI, enterJ, m, n) {
        // Grafo bipartito: nodos 0..m-1 (filas) y m..m+n-1 (columnas)
        const adj = Array.from({ length: m + n }, () => []);
        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (isBasic[i][j]) {
                    adj[i].push(m + j);
                    adj[m + j].push(i);
                }
            }
        }

        const start = enterI;
        const target = m + enterJ;
        const parent = new Array(m + n).fill(-1);
        const visited = new Array(m + n).fill(false);
        const queue = [start];
        visited[start] = true;

        while (queue.length > 0) {
            const cur = queue.shift();
            if (cur === target) {
                break;
            }
            for (const nxt of adj[cur]) {
                if (!visited[nxt]) {
                    visited[nxt] = true;
                    parent[nxt] = cur;
                    queue.push(nxt);
                }
            }
        }

        if (!visited[target]) {
            throw new Error('No se pudo construir un circuito cerrado válido en la base de MODI.');
        }

        const vertexPath = [];
        let node = target;
        while (node !== -1) {
            vertexPath.unshift(node);
            node = parent[node];
        }

        // vertexPath es [enterI, col1, row1, col2, ..., enterJ]
        const loop = [{ i: enterI, j: enterJ, sign: '+' }];
        for (let idx = 0; idx < vertexPath.length - 1; idx++) {
            const a = vertexPath[idx];
            const b = vertexPath[idx + 1];
            const row = a < m ? a : b;
            const col = (a >= m ? a : b) - m;
            const sign = idx % 2 === 0 ? '-' : '+';
            loop.push({ i: row, j: col, sign });
        }

        return loop;
    }

    function basisSignature(isBasic) {
        const parts = [];
        for (let i = 0; i < isBasic.length; i++) {
            for (let j = 0; j < isBasic[i].length; j++) {
                if (isBasic[i][j]) {
                    parts.push(`${i},${j}`);
                }
            }
        }
        return parts.join(';');
    }

    function solveModi(balanced, initialResult, objective) {
        const m = balanced.origins.length;
        const n = balanced.destinations.length;
        const costs = balanced.costs;
        const alloc = cloneMatrix(initialResult.alloc);
        const isBasic = cloneMatrix(initialResult.isBasic);
        const iterations = [];
        const seenBases = new Set([basisSignature(isBasic)]);

        let isOptimal = false;
        let optimalityStatus = 'Óptima certificada';
        let useBlandRule = false;
        let alternativeOptima = { possible: false, confirmed: false, cells: [] };
        let improvementIterations = 0;

        for (let iter = 1; iter <= MAX_MODI_ITERATIONS; iter++) {
            const { u, v } = computeModiPotentials(costs, isBasic, m, n);
            const indicators = Array.from({ length: m }, () => new Array(n).fill(null));
            const positiveCells = [];
            const zeroCells = [];

            for (let i = 0; i < m; i++) {
                for (let j = 0; j < n; j++) {
                    if (isBasic[i][j]) {
                        continue;
                    }
                    const ind = objective === 'min'
                        ? u[i] + v[j] - costs[i][j]
                        : costs[i][j] - u[i] - v[j];
                    indicators[i][j] = ind;

                    if (ind > EPS) {
                        positiveCells.push({ i, j, ind });
                    } else if (nearlyEqual(ind, 0)) {
                        zeroCells.push({ i, j, ind: 0 });
                    }
                }
            }

            if (positiveCells.length === 0) {
                isOptimal = true;

                // Verificar si alguna celda no básica con indicador 0 produce una asignación distinta
                if (zeroCells.length > 0) {
                    alternativeOptima.possible = true;
                    alternativeOptima.cells = zeroCells.map((c) => [c.i, c.j]);
                    for (const zc of zeroCells) {
                        const altLoop = findClosedLoop(isBasic, zc.i, zc.j, m, n);
                        const altNeg = altLoop.filter((step) => step.sign === '-');
                        const altTheta = Math.min(...altNeg.map((step) => alloc[step.i][step.j]));
                        if (altTheta > EPS) {
                            alternativeOptima.confirmed = true;
                            alternativeOptima.sampleCell = [zc.i, zc.j];
                            alternativeOptima.theta = altTheta;
                            break;
                        }
                    }
                }

                iterations.push({
                    iteration: iter,
                    optimalReached: true,
                    allocBefore: cloneMatrix(alloc),
                    isBasicBefore: cloneMatrix(isBasic),
                    u,
                    v,
                    indicators,
                    enteringCell: null,
                    loop: null,
                    theta: null,
                    leavingCell: null,
                    allocAfter: cloneMatrix(alloc),
                    isBasicAfter: cloneMatrix(isBasic),
                    objectiveValue: computeObjectiveValue(costs, alloc)
                });
                break;
            }

            // Seleccionar celda entrante (mayor indicador o regla de Bland si hubo repetición)
            let entering;
            if (useBlandRule) {
                entering = positiveCells[0];
            } else {
                positiveCells.sort((a, b) => {
                    const diff = b.ind - a.ind;
                    return !nearlyEqual(diff, 0) ? diff : (a.i !== b.i ? a.i - b.i : a.j - b.j);
                });
                entering = positiveCells[0];
            }

            const loop = findClosedLoop(isBasic, entering.i, entering.j, m, n);
            const negSteps = loop.filter((step) => step.sign === '-');
            const rawTheta = Math.min(...negSteps.map((step) => alloc[step.i][step.j]));
            const theta = rawTheta <= EPS ? 0 : rawTheta;

            const allocBefore = cloneMatrix(alloc);
            const isBasicBefore = cloneMatrix(isBasic);

            for (const step of loop) {
                if (step.sign === '+') {
                    alloc[step.i][step.j] += theta;
                } else {
                    alloc[step.i][step.j] = Math.max(0, alloc[step.i][step.j] - theta);
                    if (alloc[step.i][step.j] <= EPS) {
                        alloc[step.i][step.j] = 0;
                    }
                }
            }

            // Elegir celda saliente entre negativas que llegan a cero, evitando repetir bases
            const zeroNegCandidates = negSteps.filter((step) => alloc[step.i][step.j] <= EPS);
            let leaving = zeroNegCandidates[0];

            isBasic[entering.i][entering.j] = true;
            let foundNovelBasis = false;

            for (const cand of zeroNegCandidates) {
                isBasic[cand.i][cand.j] = false;
                const sig = basisSignature(isBasic);
                if (!seenBases.has(sig)) {
                    leaving = cand;
                    foundNovelBasis = true;
                    break;
                }
                isBasic[cand.i][cand.j] = true;
            }

            if (!foundNovelBasis) {
                // Intentar cualquier celda entrante alternativa que evite repetir base
                isBasic[entering.i][entering.j] = false;
                let switched = false;

                for (const altEnter of positiveCells) {
                    const altLoop = findClosedLoop(isBasic, altEnter.i, altEnter.j, m, n);
                    const altNeg = altLoop.filter((step) => step.sign === '-');
                    const altTheta = Math.max(0, Math.min(...altNeg.map((step) => allocBefore[step.i][step.j])));
                    const altZeroNeg = altNeg.filter((step) => allocBefore[step.i][step.j] - altTheta <= EPS);

                    isBasic[altEnter.i][altEnter.j] = true;
                    for (const cand of altZeroNeg) {
                        isBasic[cand.i][cand.j] = false;
                        if (!seenBases.has(basisSignature(isBasic))) {
                            // Restaurar allocBefore y aplicar este pivote anticiclado
                            for (let r = 0; r < m; r++) {
                                for (let c = 0; c < n; c++) {
                                    alloc[r][c] = allocBefore[r][c];
                                }
                            }
                            for (const step of altLoop) {
                                alloc[step.i][step.j] = step.sign === '+'
                                    ? alloc[step.i][step.j] + altTheta
                                    : Math.max(0, alloc[step.i][step.j] - altTheta);
                                if (alloc[step.i][step.j] <= EPS) {
                                    alloc[step.i][step.j] = 0;
                                }
                            }
                            entering = altEnter;
                            leaving = cand;
                            switched = true;
                            useBlandRule = true;
                            iterations.push({
                                iteration: iter,
                                optimalReached: false,
                                allocBefore,
                                isBasicBefore,
                                u,
                                v,
                                indicators,
                                enteringCell: [entering.i, entering.j],
                                enteringIndicator: entering.ind,
                                loop: altLoop,
                                theta: altTheta,
                                leavingCell: [leaving.i, leaving.j],
                                allocAfter: cloneMatrix(alloc),
                                isBasicAfter: cloneMatrix(isBasic),
                                objectiveValue: computeObjectiveValue(costs, alloc)
                            });
                            seenBases.add(basisSignature(isBasic));
                            improvementIterations++;
                            break;
                        }
                        isBasic[cand.i][cand.j] = true;
                    }
                    if (switched) {
                        break;
                    }
                    isBasic[altEnter.i][altEnter.j] = false;
                }

                if (!switched) {
                    optimalityStatus = 'No certificada como óptima (base repetida detectada por regla anticiclado)';
                    break;
                }
                continue;
            }

            seenBases.add(basisSignature(isBasic));
            improvementIterations++;

            iterations.push({
                iteration: iter,
                optimalReached: false,
                allocBefore,
                isBasicBefore,
                u,
                v,
                indicators,
                enteringCell: [entering.i, entering.j],
                enteringIndicator: entering.ind,
                loop,
                theta,
                leavingCell: [leaving.i, leaving.j],
                allocAfter: cloneMatrix(alloc),
                isBasicAfter: cloneMatrix(isBasic),
                objectiveValue: computeObjectiveValue(costs, alloc)
            });
        }

        if (!isOptimal && optimalityStatus === 'Óptima certificada') {
            optimalityStatus = `No certificada como óptima (límite de ${MAX_MODI_ITERATIONS} iteraciones alcanzado)`;
        }

        return {
            alloc,
            isBasic,
            iterations,
            improvementIterations,
            isOptimal,
            optimalityStatus,
            alternativeOptima,
            optimalObjective: computeObjectiveValue(costs, alloc)
        };
    }

    function verifyConstraints(balanced, alloc, isBasic) {
        const m = balanced.origins.length;
        const n = balanced.destinations.length;

        const rowChecks = balanced.origins.map((origin, i) => {
            const sum = alloc[i].reduce((acc, v) => acc + v, 0);
            return {
                name: origin.name,
                expected: origin.supply,
                actual: sum,
                ok: nearlyEqual(sum, origin.supply)
            };
        });

        const colChecks = balanced.destinations.map((dest, j) => {
            let sum = 0;
            for (let i = 0; i < m; i++) {
                sum += alloc[i][j];
            }
            return {
                name: dest.name,
                expected: dest.demand,
                actual: sum,
                ok: nearlyEqual(sum, dest.demand)
            };
        });

        let nonNegative = true;
        let basicCount = 0;
        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (alloc[i][j] < -EPS) {
                    nonNegative = false;
                }
                if (isBasic[i][j]) {
                    basicCount++;
                }
            }
        }

        return {
            rowChecks,
            colChecks,
            nonNegative,
            basicCount,
            expectedBasicCount: m + n - 1,
            basisOk: basicCount === m + n - 1,
            allOk: rowChecks.every((c) => c.ok) && colChecks.every((c) => c.ok) && nonNegative && basicCount === m + n - 1
        };
    }

    function solveTransport(rawInput) {
        const validated = validateInput(rawInput);
        const balanced = balanceProblem(validated);
        const vogel = solveVogel(balanced, validated.objective);
        const modi = solveModi(balanced, vogel, validated.objective);
        const constraints = verifyConstraints(balanced, modi.alloc, modi.isBasic);

        const m = balanced.origins.length;
        const n = balanced.destinations.length;

        let realTransported = 0;
        let realObjectiveValue = 0;
        let fictitiousObjectiveValue = 0;
        const routes = [];

        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                const qty = modi.alloc[i][j];
                const unitCost = balanced.costs[i][j];
                const lineTotal = qty * unitCost;
                const origin = balanced.origins[i];
                const dest = balanced.destinations[j];
                const isFictitiousRoute = origin.isFictitious || dest.isFictitious;

                if (isFictitiousRoute) {
                    fictitiousObjectiveValue += lineTotal;
                } else {
                    realTransported += qty;
                    realObjectiveValue += lineTotal;
                }

                if (qty > EPS) {
                    routes.push({
                        originIndex: i,
                        destIndex: j,
                        origin: origin.name,
                        destination: dest.name,
                        originFictitious: origin.isFictitious,
                        destFictitious: dest.isFictitious,
                        isFictitious: isFictitiousRoute,
                        quantity: qty,
                        unitCost,
                        totalCost: lineTotal
                    });
                }
            }
        }

        const demandSatisfiedPct = balanced.realDemandTotal > EPS
            ? (realTransported / balanced.realDemandTotal) * 100
            : 100;

        const averageRealUnitCost = realTransported > EPS
            ? realObjectiveValue / realTransported
            : null;

        const improvement = validated.objective === 'min'
            ? vogel.initialObjective - modi.optimalObjective
            : modi.optimalObjective - vogel.initialObjective;

        return {
            objective: validated.objective,
            fictitiousPenalty: validated.fictitiousPenalty,
            balanced,
            vogel,
            modi,
            constraints,
            routes,
            summary: {
                initialObjective: vogel.initialObjective,
                optimalObjective: modi.optimalObjective,
                improvement: Math.abs(improvement) <= EPS ? 0 : improvement,
                realTransported,
                realDemandTotal: balanced.realDemandTotal,
                realSupplyTotal: balanced.realSupplyTotal,
                demandSatisfiedPct,
                averageRealUnitCost,
                realObjectiveValue,
                fictitiousObjectiveValue,
                hasFictitiousPenalty: Math.abs(fictitiousObjectiveValue) > EPS,
                improvementIterations: modi.improvementIterations,
                isOptimal: modi.isOptimal,
                optimalityStatus: modi.optimalityStatus,
                alternativeOptima: modi.alternativeOptima
            }
        };
    }

    const api = {
        EPS,
        solveTransport
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.OptiRedTransport = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
