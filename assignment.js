(function (root) {
    'use strict';

    const EPS = 1e-7;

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
        if (!input || !Array.isArray(input.resources) || !Array.isArray(input.tasks) || !Array.isArray(input.matrix)) {
            throw new Error('Estructura de datos de asignación incompleta.');
        }
        if (input.resources.length < 1 || input.tasks.length < 1) {
            throw new Error('Debe ingresar al menos un recurso y una tarea.');
        }
        if (input.matrix.length !== input.resources.length) {
            throw new Error('La matriz de asignación no coincide con la cantidad de recursos.');
        }

        const objective = input.objective === 'max' ? 'max' : 'min';
        const variant = input.variant === 'labels' ? 'labels' : 'classic';
        const penalty = input.fictitiousPenalty === undefined || input.fictitiousPenalty === ''
            ? 0
            : Number(input.fictitiousPenalty);

        if (!Number.isFinite(penalty) || penalty < 0) {
            throw new Error('La penalización ficticia debe ser un número finito no negativo.');
        }

        const resourceKeys = new Set();
        const resources = input.resources.map((item) => {
            const name = String(item.name ?? item ?? '').trim();
            const key = normalizeKey(name);
            if (!name) {
                throw new Error('Todos los recursos deben tener un nombre.');
            }
            if (resourceKeys.has(key)) {
                throw new Error(`Nombre de recurso duplicado: "${name}".`);
            }
            resourceKeys.add(key);
            return { name, isFictitious: false };
        });

        const taskKeys = new Set();
        const tasks = input.tasks.map((item) => {
            const name = String(item.name ?? item ?? '').trim();
            const key = normalizeKey(name);
            if (!name) {
                throw new Error('Todas las tareas deben tener un nombre.');
            }
            if (taskKeys.has(key)) {
                throw new Error(`Nombre de tarea duplicado: "${name}".`);
            }
            taskKeys.add(key);
            return { name, isFictitious: false };
        });

        const values = [];
        const forbidden = [];

        for (let i = 0; i < resources.length; i++) {
            const row = input.matrix[i];
            if (!Array.isArray(row) || row.length !== tasks.length) {
                throw new Error(`La fila "${resources[i].name}" está incompleta.`);
            }
            const valRow = [];
            const forbRow = [];

            for (let j = 0; j < tasks.length; j++) {
                const cell = row[j];
                const isObj = cell !== null && typeof cell === 'object';
                const isForbidden = isObj ? Boolean(cell.forbidden) : false;
                const rawVal = isObj ? cell.value : cell;

                if (isForbidden) {
                    valRow.push(null);
                    forbRow.push(true);
                    continue;
                }

                if (rawVal === '' || rawVal === null || rawVal === undefined) {
                    throw new Error(`Celda vacía en (${resources[i].name}, ${tasks[j].name}). Ingrese un número o márquela como prohibida.`);
                }
                const num = Number(rawVal);
                if (!Number.isFinite(num)) {
                    throw new Error(`Valor no numérico o infinito en (${resources[i].name}, ${tasks[j].name}).`);
                }

                valRow.push(num);
                forbRow.push(false);
            }

            values.push(valRow);
            forbidden.push(forbRow);
        }

        return {
            resources,
            tasks,
            values,
            forbidden,
            objective,
            variant,
            fictitiousPenalty: penalty,
            requireAllRealTasks: Boolean(input.requireAllRealTasks)
        };
    }

    function maximumMatching(allowedMatrix) {
        const n = allowedMatrix.length;
        const rowMatch = new Array(n).fill(-1);
        const colMatch = new Array(n).fill(-1);

        function dfs(row, visitedCols) {
            for (let col = 0; col < n; col++) {
                if (!allowedMatrix[row][col] || visitedCols[col]) {
                    continue;
                }
                visitedCols[col] = true;
                if (colMatch[col] === -1 || dfs(colMatch[col], visitedCols)) {
                    rowMatch[row] = col;
                    colMatch[col] = row;
                    return true;
                }
            }
            return false;
        }

        let matchCount = 0;
        for (let row = 0; row < n; row++) {
            const visitedCols = new Array(n).fill(false);
            if (dfs(row, visitedCols)) {
                matchCount++;
            }
        }

        return { rowMatch, colMatch, matchCount };
    }

    function balanceMatrix(data) {
        const realRows = data.resources.length;
        const realCols = data.tasks.length;

        if (data.requireAllRealTasks && realRows < realCols) {
            throw new Error(
                `El modelo es infactible: se exige atender todas las tareas reales (${realCols}) pero solo existen ${realRows} recursos disponibles.`
            );
        }

        const order = Math.max(realRows, realCols);
        const fictitiousValue = data.objective === 'min'
            ? data.fictitiousPenalty
            : -data.fictitiousPenalty;

        const resources = data.resources.map((r) => ({ ...r }));
        const tasks = data.tasks.map((t) => ({ ...t }));
        const values = cloneMatrix(data.values);
        const forbidden = cloneMatrix(data.forbidden);

        let status = 'balanced';
        let addedType = null;
        let addedCount = 0;

        if (realRows > realCols) {
            status = 'excess_resources';
            addedType = 'tasks';
            addedCount = realRows - realCols;
            for (let k = 1; k <= addedCount; k++) {
                tasks.push({
                    name: addedCount === 1 ? 'Tarea ficticia' : `Tarea ficticia ${k}`,
                    isFictitious: true
                });
            }
            for (let i = 0; i < realRows; i++) {
                for (let k = 0; k < addedCount; k++) {
                    values[i].push(fictitiousValue);
                    forbidden[i].push(false);
                }
            }
        } else if (realCols > realRows) {
            status = 'excess_tasks';
            addedType = 'resources';
            addedCount = realCols - realRows;
            for (let k = 1; k <= addedCount; k++) {
                resources.push({
                    name: addedCount === 1 ? 'Recurso ficticio' : `Recurso ficticio ${k}`,
                    isFictitious: true
                });
                values.push(new Array(order).fill(fictitiousValue));
                forbidden.push(new Array(order).fill(false));
            }
        }

        // Comprobar factibilidad considerando asignaciones prohibidas
        const allowed = forbidden.map((row) => row.map((isForb) => !isForb));
        const feasibilityCheck = maximumMatching(allowed);
        if (feasibilityCheck.matchCount < order) {
            throw new Error(
                'El modelo es infactible: las asignaciones prohibidas impiden obtener una asignación completa válida.'
            );
        }

        return {
            order,
            realRows,
            realCols,
            resources,
            tasks,
            values,
            forbidden,
            status,
            addedType,
            addedCount,
            fictitiousValue
        };
    }

    function minimumZeroCover(zeroMatrix, rowMatch, colMatch) {
        const n = zeroMatrix.length;
        const markedRows = new Array(n).fill(false);
        const markedCols = new Array(n).fill(false);

        for (let i = 0; i < n; i++) {
            if (rowMatch[i] === -1) {
                markedRows[i] = true;
            }
        }

        let changed = true;
        while (changed) {
            changed = false;
            for (let i = 0; i < n; i++) {
                if (!markedRows[i]) {
                    continue;
                }
                for (let j = 0; j < n; j++) {
                    if (zeroMatrix[i][j] && !markedCols[j]) {
                        markedCols[j] = true;
                        changed = true;
                    }
                }
            }
            for (let j = 0; j < n; j++) {
                if (markedCols[j] && colMatch[j] !== -1 && !markedRows[colMatch[j]]) {
                    markedRows[colMatch[j]] = true;
                    changed = true;
                }
            }
        }

        const coveredRows = markedRows.map((m) => !m);
        const coveredCols = [...markedCols];
        const lineCount = coveredRows.filter(Boolean).length + coveredCols.filter(Boolean).length;

        return {
            markedRows,
            markedCols,
            coveredRows,
            coveredCols,
            lineCount
        };
    }

    function buildBinaryMatrix(rowMatch, n) {
        const binary = Array.from({ length: n }, () => new Array(n).fill(0));
        for (let i = 0; i < n; i++) {
            if (rowMatch[i] >= 0) {
                binary[i][rowMatch[i]] = 1;
            }
        }
        return binary;
    }

    function computePrimalObjective(originalValues, forbidden, binary) {
        let total = 0;
        for (let i = 0; i < binary.length; i++) {
            for (let j = 0; j < binary[i].length; j++) {
                if (binary[i][j] === 1) {
                    if (forbidden[i][j]) {
                        throw new Error('Se detectó una asignación inválida sobre una celda prohibida.');
                    }
                    total += originalValues[i][j];
                }
            }
        }
        return total;
    }

    function verifyAssignmentFeasibility(binary, forbidden) {
        const n = binary.length;
        const rowSums = new Array(n).fill(0);
        const colSums = new Array(n).fill(0);
        let noForbiddenSelected = true;

        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                const v = binary[i][j];
                rowSums[i] += v;
                colSums[j] += v;
                if (v === 1 && forbidden[i][j]) {
                    noForbiddenSelected = false;
                }
            }
        }

        const rowsOk = rowSums.every((s) => s === 1);
        const colsOk = colSums.every((s) => s === 1);
        return {
            rowsOk,
            colsOk,
            noForbiddenSelected,
            allOk: rowsOk && colsOk && noForbiddenSelected
        };
    }

    function solveClassicHungarian(balanced, objective) {
        const n = balanced.order;
        const originalValues = cloneMatrix(balanced.values);
        const forbidden = cloneMatrix(balanced.forbidden);
        const work = cloneMatrix(balanced.values);

        // Transformación para maximización (c'ij = M - cij)
        let maxTransform = null;
        if (objective === 'max') {
            let maxVal = -Infinity;
            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    if (!forbidden[i][j] && work[i][j] > maxVal) {
                        maxVal = work[i][j];
                    }
                }
            }
            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    if (!forbidden[i][j]) {
                        work[i][j] = maxVal - work[i][j];
                    }
                }
            }
            maxTransform = {
                maxAllowedValue: maxVal,
                transformedMatrix: cloneMatrix(work)
            };
        }

        // Paso 2: Reducción por filas
        const rowMins = new Array(n).fill(0);
        for (let i = 0; i < n; i++) {
            let minVal = Infinity;
            for (let j = 0; j < n; j++) {
                if (!forbidden[i][j] && work[i][j] < minVal) {
                    minVal = work[i][j];
                }
            }
            if (!Number.isFinite(minVal)) {
                throw new Error('El modelo es infactible: existe una fila sin asignaciones permitidas.');
            }
            rowMins[i] = minVal;
            for (let j = 0; j < n; j++) {
                if (!forbidden[i][j]) {
                    work[i][j] -= minVal;
                    if (Math.abs(work[i][j]) <= EPS) {
                        work[i][j] = 0;
                    }
                }
            }
        }
        const afterRowReduction = cloneMatrix(work);

        // Paso 3: Reducción por columnas
        const colMins = new Array(n).fill(0);
        for (let j = 0; j < n; j++) {
            let minVal = Infinity;
            for (let i = 0; i < n; i++) {
                if (!forbidden[i][j] && work[i][j] < minVal) {
                    minVal = work[i][j];
                }
            }
            if (!Number.isFinite(minVal)) {
                throw new Error('El modelo es infactible: existe una columna sin asignaciones permitidas.');
            }
            colMins[j] = minVal;
            for (let i = 0; i < n; i++) {
                if (!forbidden[i][j]) {
                    work[i][j] -= minVal;
                    if (Math.abs(work[i][j]) <= EPS) {
                        work[i][j] = 0;
                    }
                }
            }
        }
        const afterColReduction = cloneMatrix(work);

        // Pasos 4-10: Ceros independientes, cobertura mínima y ajustes
        const iterations = [];
        const maxIterations = n * n + 50;
        let finalRowMatch = null;
        let isOptimal = false;

        for (let iter = 1; iter <= maxIterations; iter++) {
            const zeroMatrix = Array.from({ length: n }, (_, i) =>
                Array.from({ length: n }, (__, j) => !forbidden[i][j] && Math.abs(work[i][j]) <= EPS)
            );
            const { rowMatch, colMatch, matchCount } = maximumMatching(zeroMatrix);
            const cover = minimumZeroCover(zeroMatrix, rowMatch, colMatch);

            if (matchCount === n || cover.lineCount === n) {
                if (matchCount === n) {
                    iterations.push({
                        iteration: iter,
                        matrixBeforeAdjust: cloneMatrix(work),
                        zeroMatrix,
                        rowMatch: [...rowMatch],
                        matchCount,
                        cover,
                        k: null,
                        matrixAfterAdjust: null,
                        optimalReached: true
                    });
                    finalRowMatch = rowMatch;
                    isOptimal = true;
                    break;
                }
            }

            let minUncovered = Infinity;
            for (let i = 0; i < n; i++) {
                if (cover.coveredRows[i]) {
                    continue;
                }
                for (let j = 0; j < n; j++) {
                    if (!cover.coveredCols[j] && !forbidden[i][j] && work[i][j] < minUncovered) {
                        minUncovered = work[i][j];
                    }
                }
            }

            if (!Number.isFinite(minUncovered)) {
                throw new Error('El modelo es infactible: no existen elementos permitidos sin cubrir para ajustar la matriz.');
            }

            const matrixBeforeAdjust = cloneMatrix(work);

            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    if (forbidden[i][j]) {
                        continue;
                    }
                    if (!cover.coveredRows[i] && !cover.coveredCols[j]) {
                        work[i][j] -= minUncovered;
                    } else if (cover.coveredRows[i] && cover.coveredCols[j]) {
                        work[i][j] += minUncovered;
                    }
                    if (Math.abs(work[i][j]) <= EPS) {
                        work[i][j] = 0;
                    }
                }
            }

            iterations.push({
                iteration: iter,
                matrixBeforeAdjust,
                zeroMatrix,
                rowMatch: [...rowMatch],
                matchCount,
                cover,
                k: minUncovered,
                matrixAfterAdjust: cloneMatrix(work),
                optimalReached: false
            });
        }

        if (!isOptimal || !finalRowMatch) {
            throw new Error('No se pudo certificar una asignación óptima dentro del límite de iteraciones.');
        }

        const binaryMatrix = buildBinaryMatrix(finalRowMatch, n);
        const optimalValue = computePrimalObjective(originalValues, forbidden, binaryMatrix);
        const feasibility = verifyAssignmentFeasibility(binaryMatrix, forbidden);

        const reducedCheckOk = finalRowMatch.every((col, row) => Math.abs(work[row][col]) <= EPS);

        return {
            variant: 'classic',
            rowMatch: finalRowMatch,
            binaryMatrix,
            optimalValue,
            isOptimal: isOptimal && feasibility.allOk && reducedCheckOk,
            optimalityCheck: {
                feasibility,
                reducedCheckOk,
                reducedCostSum: finalRowMatch.reduce((sum, col, row) => sum + work[row][col], 0)
            },
            procedure: {
                maxTransform,
                rowReduction: { rowMins, matrix: afterRowReduction },
                colReduction: { colMins, matrix: afterColReduction },
                iterations
            }
        };
    }

    function solveLabelsHungarian(balanced, objective) {
        const n = balanced.order;
        const originalValues = cloneMatrix(balanced.values);
        const forbidden = cloneMatrix(balanced.forbidden);
        const isMin = objective === 'min';

        const u = new Array(n).fill(0);
        const v = new Array(n).fill(0);

        for (let i = 0; i < n; i++) {
            let initVal = isMin ? Infinity : -Infinity;
            for (let j = 0; j < n; j++) {
                if (forbidden[i][j]) {
                    continue;
                }
                if (isMin ? originalValues[i][j] < initVal : originalValues[i][j] > initVal) {
                    initVal = originalValues[i][j];
                }
            }
            if (!Number.isFinite(initVal)) {
                throw new Error('El modelo es infactible: existe una fila sin asignaciones permitidas.');
            }
            u[i] = initVal;
        }

        const buildAdmissible = () =>
            Array.from({ length: n }, (_, i) =>
                Array.from({ length: n }, (__, j) => !forbidden[i][j] && nearlyEqual(u[i] + v[j], originalValues[i][j]))
            );

        let admissible = buildAdmissible();
        const initialMatching = maximumMatching(admissible);
        const rowMatch = [...initialMatching.rowMatch];
        const colMatch = [...initialMatching.colMatch];

        const initialState = {
            u: [...u],
            v: [...v],
            admissible: cloneMatrix(admissible),
            rowMatch: [...rowMatch],
            matchCount: initialMatching.matchCount
        };

        const steps = [];
        const maxSteps = n * n * 2 + 100;
        let stepCount = 0;

        while (true) {
            const startRow = rowMatch.findIndex((col) => col === -1);
            if (startRow === -1) {
                break;
            }

            let matchedThisRow = false;
            while (!matchedThisRow) {
                stepCount++;
                if (stepCount > maxSteps) {
                    throw new Error('No se alcanzó una asignación completa dentro del límite de iteraciones.');
                }

                admissible = buildAdmissible();
                const S = new Set([startRow]);
                const T = new Set();
                const parentCol = new Array(n).fill(-1);
                const queue = [startRow];
                let freeCol = -1;

                while (queue.length > 0 && freeCol === -1) {
                    const r = queue.shift();
                    for (let c = 0; c < n; c++) {
                        if (!admissible[r][c] || T.has(c)) {
                            continue;
                        }
                        T.add(c);
                        parentCol[c] = r;
                        if (colMatch[c] === -1) {
                            freeCol = c;
                            break;
                        }
                        const matchedRow = colMatch[c];
                        if (!S.has(matchedRow)) {
                            S.add(matchedRow);
                            queue.push(matchedRow);
                        }
                    }
                }

                if (freeCol !== -1) {
                    // Construir camino aumentante e invertir asignaciones
                    const path = [];
                    let curCol = freeCol;
                    while (curCol !== -1) {
                        const r = parentCol[curCol];
                        const prevCol = rowMatch[r];
                        path.unshift({ row: r, col: curCol, prevCol });
                        rowMatch[r] = curCol;
                        colMatch[curCol] = r;
                        curCol = prevCol;
                    }

                    steps.push({
                        step: steps.length + 1,
                        type: 'augment',
                        startRow,
                        S: [...S],
                        T: [...T],
                        delta: null,
                        u: [...u],
                        v: [...v],
                        admissible: cloneMatrix(admissible),
                        path,
                        rowMatch: [...rowMatch]
                    });
                    matchedThisRow = true;
                } else {
                    // Calcular ajuste delta sobre i ∈ S, j ∉ T
                    let delta = Infinity;
                    for (const i of S) {
                        for (let j = 0; j < n; j++) {
                            if (T.has(j) || forbidden[i][j]) {
                                continue;
                            }
                            const slack = isMin
                                ? originalValues[i][j] - u[i] - v[j]
                                : u[i] + v[j] - originalValues[i][j];
                            if (slack < delta) {
                                delta = slack;
                            }
                        }
                    }

                    if (!Number.isFinite(delta)) {
                        throw new Error(
                            'El modelo es infactible: no existe ningún ajuste finito posible para completar el emparejamiento.'
                        );
                    }

                    for (const i of S) {
                        u[i] = isMin ? u[i] + delta : u[i] - delta;
                    }
                    for (const j of T) {
                        v[j] = isMin ? v[j] - delta : v[j] + delta;
                    }

                    const nextAdmissible = buildAdmissible();

                    steps.push({
                        step: steps.length + 1,
                        type: 'adjust',
                        startRow,
                        S: [...S],
                        T: [...T],
                        delta,
                        u: [...u],
                        v: [...v],
                        admissible: nextAdmissible,
                        path: null,
                        rowMatch: [...rowMatch]
                    });
                }
            }
        }

        const binaryMatrix = buildBinaryMatrix(rowMatch, n);
        const zPrimal = computePrimalObjective(originalValues, forbidden, binaryMatrix);
        const zDual = u.reduce((a, b) => a + b, 0) + v.reduce((a, b) => a + b, 0);
        const primalDualEqual = Math.abs(zPrimal - zDual) <= EPS * Math.max(1, n);
        const feasibility = verifyAssignmentFeasibility(binaryMatrix, forbidden);

        let dualFeasible = true;
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                if (forbidden[i][j]) {
                    continue;
                }
                const sumUv = u[i] + v[j];
                if (isMin ? sumUv > originalValues[i][j] + EPS : sumUv < originalValues[i][j] - EPS) {
                    dualFeasible = false;
                }
            }
        }

        const complementarySlacknessOk = rowMatch.every(
            (col, row) => Math.abs(u[row] + v[col] - originalValues[row][col]) <= EPS
        );

        return {
            variant: 'labels',
            rowMatch,
            binaryMatrix,
            optimalValue: zPrimal,
            isOptimal: primalDualEqual && feasibility.allOk && dualFeasible && complementarySlacknessOk,
            optimalityCheck: {
                zPrimal,
                zDual,
                primalDualEqual,
                feasibility,
                dualFeasible,
                complementarySlacknessOk,
                u: [...u],
                v: [...v]
            },
            procedure: {
                initialState,
                steps
            }
        };
    }

    function solveAssignment(rawInput) {
        const validated = validateInput(rawInput);
        const balanced = balanceMatrix(validated);

        const solverResult = validated.variant === 'labels'
            ? solveLabelsHungarian(balanced, validated.objective)
            : solveClassicHungarian(balanced, validated.objective);

        const assignments = [];
        let realAssignmentsCount = 0;
        let realObjectiveValue = 0;
        let fictitiousObjectiveValue = 0;
        let unassignedResources = 0;
        let pendingTasks = 0;

        for (let i = 0; i < balanced.order; i++) {
            const j = solverResult.rowMatch[i];
            const resource = balanced.resources[i];
            const task = balanced.tasks[j];
            const value = balanced.values[i][j];

            if (!resource.isFictitious && !task.isFictitious) {
                realAssignmentsCount++;
                realObjectiveValue += value;
            } else {
                fictitiousObjectiveValue += value;
                if (!resource.isFictitious && task.isFictitious) {
                    unassignedResources++;
                }
                if (resource.isFictitious && !task.isFictitious) {
                    pendingTasks++;
                }
            }

            assignments.push({
                resourceIndex: i,
                taskIndex: j,
                resource: resource.name,
                task: task.name,
                resourceFictitious: resource.isFictitious,
                taskFictitious: task.isFictitious,
                isFictitious: resource.isFictitious || task.isFictitious,
                value
            });
        }

        return {
            objective: validated.objective,
            variant: validated.variant,
            fictitiousPenalty: validated.fictitiousPenalty,
            balanced,
            solver: solverResult,
            assignments,
            summary: {
                optimalValue: solverResult.optimalValue,
                realObjectiveValue,
                fictitiousObjectiveValue,
                hasFictitiousPenalty: Math.abs(fictitiousObjectiveValue) > EPS,
                realAssignmentsCount,
                realResourcesCount: balanced.realRows,
                realTasksCount: balanced.realCols,
                usedResourcesCount: realAssignmentsCount,
                unassignedResources,
                pendingTasks,
                isOptimal: solverResult.isOptimal,
                optimalityStatus: solverResult.isOptimal ? 'Óptima certificada' : 'No certificada'
            }
        };
    }

    const api = {
        EPS,
        solveAssignment
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.OptiRedAssignment = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
