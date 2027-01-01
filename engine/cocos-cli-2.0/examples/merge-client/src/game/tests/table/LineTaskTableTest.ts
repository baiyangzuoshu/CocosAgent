import { BundleName } from "../../Scripts/Config/Constant";
import { ResManager } from "../../FrameWork/manager/ResManager";

type RawLineTask = {
    id?: unknown;
    next?: unknown;
    cate?: unknown;
    Building?: unknown;
    need?: unknown;
    pos?: unknown;
    name?: unknown;
};

type RawBuilding = {
    id?: unknown;
    lotx?: unknown;
    loty?: unknown;
    name?: unknown;
};

type RawMap = {
    width?: unknown;
    height?: unknown;
    areaArr?: unknown;
};

type GridPoint = { x: number; y: number };

type LineTaskIssue = {
    id?: number;
    reason: string;
    pos?: string;
    cell?: GridPoint;
    area?: number;
    buildingId?: number;
    name?: string;
};

const LINE_TASK_TABLE_PATH = 'auditJson/tblinetask';
const BUILDING_TABLE_PATH = "Table/json/tbbuilding";
const MAP_TABLE_PATH = "Table/Map/1";
const FIRST_TASK_ID = 10001;

export async function runLineTaskTableTest(): Promise<string> {
    try {
        const [taskData, buildingData, mapData] = await Promise.all([
            loadJson<RawLineTask[]>(LINE_TASK_TABLE_PATH),
            loadJson<RawBuilding[]>(BUILDING_TABLE_PATH),
            loadJson<RawMap>(MAP_TABLE_PATH),
        ]);
        const result = inspectLineTasks(taskData, buildingData, mapData);
        return formatLineTaskResult(result);
    } catch (error) {
        return [
            "[FAILED] LINE-TASK-001 线性任务表坐标检查",
            `执行失败：${error instanceof Error ? error.message : String(error)}`,
            "Summary: 0 passed, 1 failed, 0 skipped, 1 total",
        ].join("\n");
    }
}

async function loadJson<T>(path: string): Promise<T> {
    const asset = await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, path, cc.JsonAsset) as cc.JsonAsset;
    if (!asset || asset.json === undefined || asset.json === null) {
        throw new Error(`无法加载 JSON 表：${path}`);
    }
    return asset.json as T;
}

function inspectLineTasks(tasks: RawLineTask[], buildings: RawBuilding[], map: RawMap): {
    sortedTasks: RawLineTask[];
    issues: LineTaskIssue[];
    width: number;
    height: number;
    checkedPositionCount: number;
} {
    const width = toPositiveInteger(map.width);
    const height = toPositiveInteger(map.height);
    const areaArr = Array.isArray(map.areaArr) ? map.areaArr : [];
    const buildingById: { [id: number]: RawBuilding } = {};
    const issues: LineTaskIssue[] = [];
    const sortedTasks = tasks.slice().sort((a, b) => toNumber(a.id) - toNumber(b.id));
    let checkedPositionCount = 0;

    buildings.forEach((building) => {
        const id = toNumber(building.id);
        if (id > 0) {
            buildingById[id] = building;
        }
    });

    if (width <= 0 || height <= 0) {
        issues.push({ reason: "地图宽高配置无效" });
    }
    if (areaArr.length < width * height) {
        issues.push({
            reason: `地图 areaArr 数量不足：需要 ${width * height}，实际 ${areaArr.length}`,
        });
    }

    const taskIds = sortedTasks.map((task) => toNumber(task.id));
    sortedTasks.forEach((task, index) => {
        const taskId = toNumber(task.id);
        const taskName = toStringValue(task.name);
        if (taskId < FIRST_TASK_ID) {
            issues.push({ id: taskId, reason: `任务 id 小于起始 id ${FIRST_TASK_ID}`, name: taskName });
            return;
        }
        if (index > 0 && taskId === taskIds[index - 1]) {
            issues.push({ id: taskId, reason: "任务 id 重复", name: taskName });
        }

        const category = toNumber(task.cate);
        if (category === 3) {
            return;
        }

        const buildIds = toNumberArray(task.Building);
        const posText = toStringValue(task.pos);
        if (buildIds.length <= 0) {
            issues.push({ id: taskId, reason: "建造/升级任务缺少 Building", pos: posText, name: taskName });
            return;
        }
        if (!posText) {
            issues.push({ id: taskId, reason: "建造/升级任务缺少 pos 坐标", buildingId: buildIds[0], name: taskName });
            return;
        }

        const positions = parsePositions(posText);
        if (positions.length <= 0 || positions.length !== posText.split(";").length) {
            issues.push({ id: taskId, reason: "pos 坐标格式无效，期望 x,y 或 x,y;x,y", pos: posText, name: taskName });
            return;
        }

        positions.forEach((position, positionIndex) => {
            checkedPositionCount += 1;
            const buildingId = buildIds[Math.min(positionIndex, buildIds.length - 1)];
            const building = buildingById[buildingId];
            if (!building) {
                issues.push({ id: taskId, reason: "找不到 Building 配置", pos: posText, buildingId, name: taskName });
                return;
            }

            const lotx = Math.max(1, toPositiveInteger(building.lotx) || 1);
            const loty = Math.max(1, toPositiveInteger(building.loty) || 1);
            for (let dy = 0; dy < loty; dy += 1) {
                for (let dx = 0; dx < lotx; dx += 1) {
                    const cell = { x: position.x + dx, y: position.y + dy };
                    if (cell.x < 0 || cell.y < 0 || cell.x >= width || cell.y >= height) {
                        issues.push({ id: taskId, reason: "坐标超出地图边界", pos: posText, cell, buildingId, name: taskName });
                        continue;
                    }

                    const area = toNumber(areaArr[cell.y * width + cell.x]);
                    if (area <= 0 || area === 99) {
                        issues.push({ id: taskId, reason: "坐标落在不可建造区域", pos: posText, cell, area, buildingId, name: taskName });
                    }
                }
            }
        });
    });

    const maxTaskId = taskIds.length > 0 ? Math.max.apply(null, taskIds) : FIRST_TASK_ID - 1;
    for (let expectedId = FIRST_TASK_ID; expectedId <= maxTaskId; expectedId += 1) {
        if (taskIds.indexOf(expectedId) < 0) {
            issues.push({ id: expectedId, reason: "任务 id 不连续，缺少该任务" });
        }
    }

    return { sortedTasks, issues, width, height, checkedPositionCount };
}

function parsePositions(posText: string): GridPoint[] {
    return posText.split(";").map((item) => {
        const parts = item.split(",");
        if (parts.length !== 2 || !/^-?\d+$/.test(parts[0].trim()) || !/^-?\d+$/.test(parts[1].trim())) {
            return null;
        }
        return { x: Number(parts[0].trim()), y: Number(parts[1].trim()) };
    }).filter((item) => !!item) as GridPoint[];
}

function formatLineTaskResult(result: {
    sortedTasks: RawLineTask[];
    issues: LineTaskIssue[];
    width: number;
    height: number;
    checkedPositionCount: number;
}): string {
    const passed = result.issues.length <= 0;
    const maxId = result.sortedTasks.length > 0
        ? Math.max.apply(null, result.sortedTasks.map((task) => toNumber(task.id)))
        : FIRST_TASK_ID - 1;
    const detail = {
        table: 'auditJson/tblinetask.json',
        startId: FIRST_TASK_ID,
        endId: maxId,
        taskCount: result.sortedTasks.length,
        checkedPositionCount: result.checkedPositionCount,
        map: { width: result.width, height: result.height },
        issues: result.issues,
    };
    return [
        `${passed ? "[PASSED]" : "[FAILED]"} LINE-TASK-001 线性任务表坐标检查 (0ms)${passed ? "" : ` - 发现 ${result.issues.length} 个问题`}`,
        `Summary: ${passed ? 1 : 0} passed, ${passed ? 0 : 1} failed, 0 skipped, 1 total`,
        "\n线性任务表检查详情：",
        JSON.stringify(detail, null, 2),
    ].join("\n");
}

function toNumber(value: unknown): number {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function toPositiveInteger(value: unknown): number {
    const number = Math.floor(toNumber(value));
    return number > 0 ? number : 0;
}

function toNumberArray(value: unknown): number[] {
    return Array.isArray(value) ? value.map((item) => toNumber(item)).filter((item) => item > 0) : [];
}

function toStringValue(value: unknown): string {
    return value === undefined || value === null ? "" : String(value).trim();
}
