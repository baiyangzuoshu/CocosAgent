import { ChessType } from "../../../Scripts/Config/Constant";
import type { mapData, successResponse } from "../../../Scripts/Config/types";
import { isDevTestEnabled, TestModule } from "../../TestConfig";

export type GameGeneratorBuildTestInput = {
    sourceItemId: number;
    sourceGuid: number;
    sourceGitemid: number;
    sourceNum: number;
    sourceState: number;
    sourceEndTime: number;
    sourceType: number;
    targetGuid: number;
};

const GeneratedItemId = 41001;
let generatedGitemidSeed = Date.now();

export function createGameGeneratorBuildTestResponse(input: GameGeneratorBuildTestInput): successResponse | undefined {
    if (!isDevTestEnabled(TestModule.GameGeneratorBuild)) {
        return undefined;
    }

    const sourceItem: mapData = {
        end_time: Math.max(0, Number(input.sourceEndTime) || 0),
        gitemid: Math.max(0, Number(input.sourceGitemid) || 0),
        guid: Math.max(0, Number(input.sourceGuid) || 0),
        id: Math.max(0, Number(input.sourceItemId) || 0),
        num: Math.max(0, Math.floor(Number(input.sourceNum) || 0)),
        state: Number(input.sourceState) || 0,
        index: 0,
        type: Number(input.sourceType) || ChessType.Common,
    };
    const generatedItem: mapData = {
        end_time: 0,
        gitemid: ++generatedGitemidSeed,
        guid: Math.max(0, Number(input.targetGuid) || 0),
        id: GeneratedItemId,
        num: 0,
        state: 0,
        index: 0,
        type: ChessType.Common,
    };

    return {
        air_drop: null,
        air_drop_time: null,
        code: 0,
        items: null,
        show: null,
        maps: null,
        left_time: null,
        store: null,
        store_count: null,
        menus: [],
        msg: "",
        show_maps: [sourceItem, generatedItem],
        fog_maps: null,
        pvp_count: null,
        item_id: null,
        show_items: null,
        show_bag: null,
        guide: null,
    };
}
