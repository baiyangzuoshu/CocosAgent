export type SafeBuildSpeed = 1 | 2 | 4 | 8;

export type GridCell = { x: number; y: number };

const FixedOneCostGeneratorTypes: number[] = [4, 5, 6, 7, 8];

export function getFootprintCells(data: {
    originX: number;
    originY: number;
    width: number;
    height: number;
}): GridCell[] {
    const { originX, originY, width, height } = data;
    const cells: GridCell[] = [];
    for (let y = originY; y < originY + height; y += 1) {
        for (let x = originX; x < originX + width; x += 1) {
            cells.push({ x, y });
        }
    }
    return cells;
}

export function isCellInsideFootprint(
    data: { originX: number; originY: number; width: number; height: number; cellX: number; cellY: number },
): boolean {
    const { originX, originY, width, height, cellX, cellY } = data;
    return cellX >= originX
        && cellX < originX + width
        && cellY >= originY
        && cellY < originY + height;
}

export function isBuildableMapArea(areaId: number, currentArea: number): boolean {
    return areaId !== 99 && areaId <= currentArea;
}

export function getSafeBuildSpeedLevel(level: number | undefined | null): SafeBuildSpeed {
    const value = Number(level);
    if (value === 2 || value === 4 || value === 8) {
        return value as SafeBuildSpeed;
    }
    return 1;
}

export function getNormalManualBuildNumCost(
    generatorType: number | undefined,
    speed: number | undefined | null,
): number {
    if (FixedOneCostGeneratorTypes.indexOf(Number(generatorType)) !== -1) {
        return 1;
    }
    return getSafeBuildSpeedLevel(speed);
}

export function deductOneManualBuildNum(currentNum: number | undefined | null): { nextNum: number; cost: 1 } | null {
    const normalized = Math.max(0, Number(currentNum) || 0);
    if (normalized < 1) {
        return null;
    }
    return { nextNum: normalized - 1, cost: 1 };
}

export function reconcileManualBuildNum(
    currentNum: number | undefined | null,
    serverNum: number | undefined | null,
): number {
    const current = Math.max(0, Number(currentNum) || 0);
    const server = Math.max(0, Number(serverNum) || 0);
    return Math.min(current, server);
}

export function rollbackManualBuildNum(requestBase: number, currentNum: number, cost: number): number {
    const base = Math.max(0, Number(requestBase) || 0);
    const current = Math.max(0, Number(currentNum) || 0);
    const normalizedCost = Math.max(0, Number(cost) || 0);
    return Math.min(base, current + normalizedCost);
}
