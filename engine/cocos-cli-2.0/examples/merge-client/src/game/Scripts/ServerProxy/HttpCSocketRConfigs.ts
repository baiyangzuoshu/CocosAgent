import { CakeSocketId, SocketId } from './msgID';
import { NetRequestCode } from './NetRequestCode';
import * as Protocol from './Protocol';
import { convertLongToNumber, numberToLong } from './ProtoLongUtil';

type SocketEncoder<P> = (param: P) => Uint8Array;
type SocketDecoder<D> = (buffer: Uint8Array) => D;

export interface SocketRequestConfig<P = unknown, D = unknown> {
    route: string;
    encode?: SocketEncoder<P>;
    decode?: SocketDecoder<D>;
    timeoutMs?: number;
}

interface SocketRequestRegisterConfig {
    msgId: string;
    config: SocketRequestConfig<never, unknown>;
}

// Protobuf 省略的非 optional 零值/空数组，在兼容入口恢复成原 HTTP 回调数据。
// 活动仓库和格子 optional 字段不补默认值，保留“未变化”与显式 0 的区别。
function normalizeFogInfo(data: Protocol.S2C_FogBoardInfo_Res): Protocol.S2C_FogBoardInfo_Res {
    return {
        'season': 0,
        'end_time': { 'low': 0, 'high': 0, 'unsigned': false },
        'fog_maps': [],
        'fog_bag_array': [],
        'point': 0,
        'reward': [],
        'task_point': 0,
        'task_reward': [],
        'board_index': '0',
        ...data,
    };
}

function normalizeFogTask(data: Protocol.S2C_FogBoardTaskInfo_Res): Protocol.S2C_FogBoardTaskInfo_Res {
    return { 'task_vip': 0, 'task_point': 0, 'task_reward': [], 'task_vip_reward': [], ...data };
}

function normalizeFogOperation(data: Protocol.S2C_FogBoardPut_Res): Protocol.S2C_FogBoardPut_Res {
    return {
        ...normalizeFogTask(data),
        'fog_maps': [],
        'fog_bag_array': [],
        'point': 0,
        'reward': [],
        ...data,
    };
}

function normalizeFogHandbook(data: Protocol.FogHandbookInfoRes): Protocol.FogHandbookInfoRes {
    return { 'items': [], 'reward': [], ...data };
}

function normalizeFogHandbookReward(data: Protocol.S2C_FogHandbookNew_Res): Protocol.S2C_FogHandbookNew_Res {
    return { ...data, 'handbook': normalizeFogHandbook(data['handbook'] || {}) };
}

function encodeDriftDisplay(param: Protocol.C2S_DriftDisplay_Req): Uint8Array {
    // 兼容层会将所有数字转换为 Long；int32 档位需还原，int64 积分保留 Long 编码。
    const values = convertLongToNumber(param);
    return Protocol['encodeC2S_DriftDisplay_Req']({
        'display_stage_id': values['display_stage_id'] ?? 0,
        'display_score': numberToLong(values['display_score'] ?? 0),
    });
}

function encodeMenuReward(param: Protocol.C2S_TaskMenuReward_Req): Uint8Array {
    const values = convertLongToNumber(param);
    return Protocol['encodeC2S_TaskMenuReward_Req']({
        ...param,
        'fps': values['fps'] ?? 0,
    });
}

function normalizeMenuReward(data: Protocol.S2C_TaskMenuReward_Res): Protocol.S2C_TaskMenuReward_Res {
    return { 'show': [], 'maps': [], 'menus': [], 'show_maps': [], 'left_time': numberToLong(0), ...data };
}

export const HttpCompatibleSocketRequestConfigs: Array<SocketRequestRegisterConfig> = [
    {
        msgId: NetRequestCode.bakingMatch,
        config: {
            route: CakeSocketId.C2S_CakeMatch_Req,
            encode: (param: Protocol.C2S_CakeMatch_Req) =>
                Protocol['encodeC2S_CakeMatch_Req']({
                    'match_kind': convertLongToNumber(param)['match_kind'] ?? 0,
                }),
            decode: Protocol['decodeS2C_CakeMatch_Res'],
        },
    },
    {
        msgId: NetRequestCode.bakingStart,
        config: {
            route: CakeSocketId.C2S_CakeStart_Req,
            encode: Protocol['encodeC2S_CakeStart_Req'],
            decode: Protocol['decodeS2C_CakeStart_Res'],
        },
    },
    {
        msgId: NetRequestCode.bakingResultConfirm,
        config: {
            route: CakeSocketId.C2S_CakeResultConfirm_Req,
            encode: Protocol['encodeC2S_CakeResultConfirm_Req'],
            decode: Protocol['decodeS2C_CakeResultConfirm_Res'],
        },
    },
    {
        msgId: NetRequestCode.bakingDisplay,
        config: {
            route: CakeSocketId.C2S_CakeDisplay_Req,
            encode: (param: Protocol.C2S_CakeDisplay_Req) => {
                const values = convertLongToNumber(param);
                return Protocol['encodeC2S_CakeDisplay_Req']({
                    'match_id': values['match_id'],
                    'display_players': (values['display_players'] ?? []).map(player => ({
                        'id': player['id'],
                        'score': numberToLong(player['score'] ?? 0),
                    })),
                });
            },
            decode: Protocol['decodeS2C_CakeDisplay_Res'],
        },
    },
    {
        msgId: NetRequestCode.bakingInfo,
        config: {
            route: CakeSocketId.C2S_CakeInfo_Req,
            encode: Protocol['encodeC2S_CakeInfo_Req'],
            decode: Protocol['decodeS2C_CakeInfo_Res'],
        },
    },
    {
        msgId: NetRequestCode.menureward,
        config: {
            route: SocketId.C2S_TaskMenuReward_Req,
            encode: encodeMenuReward,
            decode: buffer => normalizeMenuReward(Protocol['decodeS2C_TaskMenuReward_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.ShopBuyToBoard,
        config: {
            route: SocketId.C2S_ShopBuyToBoard_Req,
            encode: Protocol['encodeC2S_ShopBuyToBoard_Req'],
            decode: Protocol['decodeS2C_ShopBuyToBoard_Res'],
        },
    },
    {
        msgId: NetRequestCode.DriftDisplay,
        config: {
            route: SocketId.C2S_DriftDisplay_Req,
            encode: encodeDriftDisplay,
            decode: Protocol['decodeS2C_DriftDisplay_Res'],
        },
    },
    {
        msgId: NetRequestCode.DriftInfo,
        config: {
            route: SocketId.C2S_DriftInfo_Req,
            encode: Protocol['encodeC2S_DriftInfo_Req'],
            decode: Protocol['decodeS2C_DriftInfo_Res'],
        },
    },
    {
        msgId: NetRequestCode.fogboardinfo,
        config: {
            route: SocketId.C2S_FogBoardInfo_Req,
            encode: Protocol['encodeC2S_FogBoardInfo_Req'],
            decode: buffer => ({
                'auto_merge_open': 0,
                'auto_merge_level': 0,
                'upgrade_need': 0,
                ...normalizeFogInfo(Protocol['decodeS2C_FogBoardInfo_Res'](buffer)),
            }),
        },
    },
    {
        msgId: NetRequestCode.fogboardTaskinfo,
        config: {
            route: SocketId.C2S_FogBoardTaskInfo_Req,
            encode: Protocol['encodeC2S_FogBoardTaskInfo_Req'],
            decode: buffer => ({
                'auto_merge_open': 0,
                ...normalizeFogTask(Protocol['decodeS2C_FogBoardTaskInfo_Res'](buffer)),
            }),
        },
    },
    {
        msgId: NetRequestCode.foghandbookInfo,
        config: {
            route: SocketId.C2S_FogHandbookInfo_Req,
            encode: Protocol['encodeC2S_FogHandbookInfo_Req'],
            decode: buffer => normalizeFogHandbook(Protocol['decodeS2C_FogHandbookInfo_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardshadecheck,
        config: {
            route: SocketId.C2S_FogBoardShadeCheck_Req,
            encode: Protocol['encodeC2S_FogBoardShadeCheck_Req'],
            decode: buffer => normalizeFogInfo(Protocol['decodeS2C_FogBoardShadeCheck_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardput,
        config: {
            route: SocketId.C2S_FogBoardPut_Req,
            encode: (param: { dest?: Protocol.Long | number }) =>
                Protocol['encodeC2S_FogBoardPut_Req']({
                    'dest': convertLongToNumber(param['dest']),
                }),
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardPut_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardmove,
        config: {
            route: SocketId.C2S_FogBoardMove_Req,
            encode: (param: { source?: Protocol.Long; dest?: Protocol.Long | number }) =>
                Protocol['encodeC2S_FogBoardMove_Req']({
                    'source': param['source'],
                    'dest': convertLongToNumber(param['dest']),
                }),
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardMove_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboarddig,
        config: {
            route: SocketId.C2S_FogBoardDig_Req,
            encode: Protocol['encodeC2S_FogBoardDig_Req'],
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardDig_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardconsume,
        config: {
            route: SocketId.C2S_FogBoardConsume_Req,
            encode: Protocol['encodeC2S_FogBoardConsume_Req'],
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardConsume_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardautomerge,
        config: {
            route: SocketId.C2S_FogBoardAutoMerge_Req,
            encode: Protocol['encodeC2S_FogBoardAutoMerge_Req'],
            decode: buffer => ({
                'before': [],
                'after': [],
                'reveal': [],
                ...Protocol['decodeS2C_FogBoardAutoMerge_Res'](buffer),
            }),
        },
    },
    {
        msgId: NetRequestCode.fogboardmerge,
        config: {
            route: SocketId.C2S_FogBoardMerge_Req,
            encode: Protocol['encodeC2S_FogBoardMerge_Req'],
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardMerge_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardbuild,
        config: {
            route: SocketId.C2S_FogBoardBuild_Req,
            encode: (param: {
                id?: Protocol.Long | number;
                source?: Protocol.Long | number;
                dest?: Protocol.Long | number;
            }) =>
                Protocol['encodeC2S_FogBoardBuild_Req']({
                    'id': convertLongToNumber(param['id']),
                    'source': convertLongToNumber(param['source']),
                    'dest': convertLongToNumber(param['dest']),
                }),
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardBuild_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardreward,
        config: {
            route: SocketId.C2S_FogBoardReward_Req,
            encode: (param: { id?: Protocol.Long | number }) =>
                Protocol['encodeC2S_FogBoardReward_Req']({
                    'id': convertLongToNumber(param['id']),
                }),
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardReward_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardTaskreward,
        config: {
            route: SocketId.C2S_FogBoardTaskReward_Req,
            encode: (param: { id?: Protocol.Long | number; type?: Protocol.Long | number }) =>
                Protocol['encodeC2S_FogBoardTaskReward_Req']({
                    'id': convertLongToNumber(param['id']),
                    'type': convertLongToNumber(param['type']),
                }),
            decode: buffer => normalizeFogOperation(Protocol['decodeS2C_FogBoardTaskReward_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.fogboardSeasonsettlement,
        config: {
            route: SocketId.C2S_FogBoardSeasonSettlement_Req,
            encode: Protocol['encodeC2S_FogBoardSeasonSettlement_Req'],
            decode: Protocol['decodeS2C_FogBoardSeasonSettlement_Res'],
        },
    },
    {
        msgId: NetRequestCode.foghandbookPoint,
        config: {
            route: SocketId.C2S_FogHandbookNew_Req,
            encode: (param: { id?: Protocol.Long | number }) =>
                Protocol['encodeC2S_FogHandbookNew_Req']({
                    'id': convertLongToNumber(param['id']),
                }),
            decode: buffer => normalizeFogHandbookReward(Protocol['decodeS2C_FogHandbookNew_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.foghandbookReward,
        config: {
            route: SocketId.C2S_FogHandbookReward_Req,
            encode: (param: { id?: Protocol.Long | number }) =>
                Protocol['encodeC2S_FogHandbookReward_Req']({
                    'id': convertLongToNumber(param['id']),
                }),
            decode: buffer => normalizeFogHandbookReward(Protocol['decodeS2C_FogHandbookReward_Res'](buffer)),
        },
    },
    {
        msgId: NetRequestCode.move,
        config: {
            route: SocketId.C2S_StageMove_Req,
            encode: Protocol['encodeC2S_StageMove_Req'],
            decode: Protocol['decodeS2C_StageMove_Res'],
        },
    },
    {
        msgId: NetRequestCode.merge,
        config: {
            route: SocketId.C2S_StageMerge_Req,
            encode: Protocol['encodeC2S_StageMerge_Req'],
            decode: Protocol['decodeS2C_StageMerge_Res'],
        },
    },
    {
        msgId: NetRequestCode.build,
        config: {
            route: SocketId.C2S_StageBuild_Req,
            encode: Protocol['encodeC2S_StageBuild_Req'],
            decode: Protocol['decodeS2C_StageBuild_Res'],
        },
    },
    {
        msgId: NetRequestCode.sell,
        config: {
            route: SocketId.C2S_StageSell_Req,
            encode: Protocol['encodeC2S_StageSell_Req'],
            decode: Protocol['decodeS2C_StageSell_Res'],
        },
    },
    {
        msgId: NetRequestCode.buildauto,
        config: {
            route: SocketId.C2S_StageBuildAuto_Req,
            encode: Protocol['encodeC2S_StageBuildAuto_Req'],
            decode: Protocol['decodeS2C_StageBuildAuto_Res'],
        },
    },
    {
        msgId: NetRequestCode.gem,
        config: {
            route: SocketId.C2S_StageGem_Req,
            encode: Protocol['encodeC2S_StageGem_Req'],
            decode: Protocol['decodeS2C_StageGem_Res'],
        },
    },
    {
        msgId: NetRequestCode.clipper,
        config: {
            route: SocketId.C2S_StageClipper_Req,
            encode: Protocol['encodeC2S_StageClipper_Req'],
            decode: Protocol['decodeS2C_StageClipper_Res'],
        },
    },
    {
        msgId: NetRequestCode.basebox,
        config: {
            route: SocketId.C2S_StageBaseBox_Req,
            encode: Protocol['encodeC2S_StageBaseBox_Req'],
            decode: Protocol['decodeS2C_StageBaseBox_Res'],
        },
    },
    {
        msgId: NetRequestCode.boxopen,
        config: {
            route: SocketId.C2S_StageBoxOpen_Req,
            encode: Protocol['encodeC2S_StageBoxOpen_Req'],
            decode: Protocol['decodeS2C_StageBoxOpen_Res'],
        },
    },
    {
        msgId: NetRequestCode.buildCd,
        config: {
            route: SocketId.C2S_StageBuildCd_Req,
            encode: Protocol['encodeC2S_StageBuildCd_Req'],
            decode: Protocol['decodeS2C_StageBuildCd_Res'],
        },
    },
    {
        msgId: NetRequestCode.buildOpen,
        config: {
            route: SocketId.C2S_StageBuildItemOpen_Req,
            encode: Protocol['encodeC2S_StageBuildItemOpen_Req'],
            decode: Protocol['decodeS2C_StageBuildItemOpen_Res'],
        },
    },
    {
        msgId: NetRequestCode.buy,
        config: {
            route: SocketId.C2S_StageBuy_Req,
            encode: Protocol['encodeC2S_StageBuy_Req'],
            decode: Protocol['decodeS2C_StageBuy_Res'],
        },
    },
    {
        msgId: NetRequestCode.recall,
        config: {
            route: SocketId.C2S_StageRecall_Req,
            encode: Protocol['encodeC2S_StageRecall_Req'],
            decode: Protocol['decodeS2C_StageRecall_Res'],
        },
    },
    {
        msgId: NetRequestCode.tear,
        config: {
            route: SocketId.C2S_StageTear_Req,
            encode: Protocol['encodeC2S_StageTear_Req'],
            decode: Protocol['decodeS2C_StageTear_Res'],
        },
    },
    {
        msgId: NetRequestCode.sand,
        config: {
            route: SocketId.C2S_StageSand_Req,
            encode: Protocol['encodeC2S_StageSand_Req'],
            decode: Protocol['decodeS2C_StageSand_Res'],
        },
    },
    {
        msgId: NetRequestCode.acquire,
        config: {
            route: SocketId.C2S_StageAcquire_Req,
            encode: Protocol['encodeC2S_StageAcquire_Req'],
            decode: Protocol['decodeS2C_StageAcquire_Res'],
        },
    },
    {
        msgId: NetRequestCode.factoryCollect,
        config: {
            route: SocketId.C2S_FactoryCollect_Req,
            encode: Protocol['encodeC2S_FactoryCollect_Req'],
            decode: Protocol['decodeS2C_FactoryCollect_Res'],
        },
    },
    {
        msgId: NetRequestCode.factoryMerge,
        config: {
            route: SocketId.C2S_FactoryMerge_Req,
            encode: Protocol['encodeC2S_FactoryMerge_Req'],
            decode: Protocol['decodeS2C_FactoryMerge_Res'],
        },
    },
    {
        msgId: NetRequestCode.gowarehouse,
        config: {
            route: SocketId.C2S_RolePutIn_Req,
            encode: Protocol['encodeC2S_RolePutIn_Req'],
            decode: Protocol['decodeS2C_RolePutIn_Res'],
        },
    },
    {
        msgId: NetRequestCode.leavewarehouse,
        config: {
            route: SocketId.C2S_RolePullOut_Req,
            encode: Protocol['encodeC2S_RolePullOut_Req'],
            decode: Protocol['decodeS2C_RolePullOut_Res'],
        },
    },

    {
        msgId: NetRequestCode.MainTaskReward,
        config: {
            route: SocketId.C2S_TaskLineReward_Req,
            encode: (param: { id?: Protocol.Long; fps?: Protocol.Long | number }) =>
                Protocol['encodeC2S_TaskLineReward_Req']({
                    'id': param['id'],
                    // The compatibility adapter converts request numbers to Long before encoding.
                    'fps': convertLongToNumber(param['fps']),
                }),
            decode: Protocol['decodeS2C_TaskLineReward_Res'],
        },
    },
    {
        msgId: NetRequestCode.DiamondBuy,
        config: {
            route: SocketId.C2S_CostDiamond_Req,
            encode: (param: Protocol.C2S_CostDiamond_Req) =>
                Protocol['encodeC2S_CostDiamond_Req']({
                    ...param,
                    'season_id': convertLongToNumber(param['season_id']),
                }),
            decode: Protocol['decodeS2C_CostDiamond_Res'],
        },
    },
    {
        msgId: NetRequestCode.activityGet,
        config: {
            route: SocketId.C2S_ActivityGet_Req,
            encode: Protocol['encodeC2S_ActivityGet_Req'],
            decode: Protocol['decodeS2C_ActivityGet_Res'],
        },
    },
    {
        msgId: NetRequestCode.GiftRealInfo,
        config: {
            route: SocketId.C2S_GiftInfo_Req,
            encode: Protocol['encodeC2S_GiftInfo_Req'],
            decode: Protocol['decodeS2C_GiftInfo_Res'],
        },
    },
    {
        msgId: NetRequestCode.GiftInfiniteInfo,
        config: {
            route: SocketId.C2S_GiftInfiniteInfo_Req,
            encode: Protocol['encodeC2S_GiftInfiniteInfo_Req'],
            decode: Protocol['decodeS2C_GiftInfiniteInfo_Res'],
        },
    },
    {
        msgId: NetRequestCode.GiftInfiniteClaim,
        config: {
            route: SocketId.C2S_GiftInfiniteClaim_Req,
            encode: Protocol['encodeC2S_GiftInfiniteClaim_Req'],
            decode: Protocol['decodeS2C_GiftInfiniteClaim_Res'],
        },
    },
    {
        msgId: NetRequestCode.GiftRealTrigger,
        config: {
            route: SocketId.C2S_GiftTrigger_Req,
            encode: Protocol['encodeC2S_GiftTrigger_Req'],
            decode: Protocol['decodeS2C_GiftTrigger_Res'],
        },
    },
    {
        msgId: NetRequestCode.GiftRealBuy,
        config: {
            route: SocketId.C2S_CostDiamond_Req,
            encode: Protocol['encodeC2S_CostDiamond_Req'],
            decode: Protocol['decodeS2C_CostDiamond_Res'],
        },
    },
];
