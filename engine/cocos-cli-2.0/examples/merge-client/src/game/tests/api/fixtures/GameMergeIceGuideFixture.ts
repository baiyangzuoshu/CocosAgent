import { ChessType, GuideTriggerIceID } from "../../../Scripts/Config/Constant";
import PlayerManager from "../../../Scripts/Manager/PlayerManager";
import type { mapData, successResponse } from "../../../Scripts/Config/types";
import { isDevTestEnabled, TestModule } from "../../TestConfig";

export type GameMergeIceGuideTestInput = {
    mergedItemId: number;
    sourceGuid: number;
    sourceGitemid: number;
    targetGuid: number;
    targetGitemid: number;
    iceItemId: number;
    iceDuration: number;
    serverTime: number;
};

export function isGameMergeIceGuideTestEnabled(): boolean {
    return isDevTestEnabled(TestModule.GameMergeIceGuide);
}

/** 开发测试：用正式合成回包结构在源格生成一个限时冰冻棋子。 */
export function createGameMergeIceGuideTestResponse(input: GameMergeIceGuideTestInput): successResponse | undefined {
    if (!isGameMergeIceGuideTestEnabled()) {
        return undefined;
    }

    const playerManager = PlayerManager.getInstance();
    if (!playerManager.guideTrigger.some(id => Number(id) === GuideTriggerIceID)) {
        playerManager.guideTrigger.push(GuideTriggerIceID);
    }

    const mergedItemId = Number(input.mergedItemId || 0);
    const iceItemId = Number(input.iceItemId || 0);
    if (!mergedItemId || !iceItemId || !input.sourceGuid || !input.sourceGitemid || !input.targetGuid || !input.targetGitemid) {
        return undefined;
    }

    const showMaps: mapData[] = [
        {
            end_time: 0,
            gitemid: input.targetGitemid,
            guid: input.targetGuid,
            id: mergedItemId,
            num: 0,
            state: 0,
            index: 0,
            type: ChessType.Common,
        },
        {
            end_time: Math.ceil(input.serverTime + Math.max(1, input.iceDuration)),
            gitemid: input.sourceGitemid,
            guid: input.sourceGuid,
            id: iceItemId,
            num: 0,
            state: 0,
            index: 0,
            type: ChessType.ice,
        },
    ];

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
        show_maps: showMaps,
        fog_maps: null,
        pvp_count: null,
        item_id: null,
        show_items: null,
        show_bag: null,
        guide: null,
    };
}
