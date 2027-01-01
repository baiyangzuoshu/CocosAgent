import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import * as Protocol from "../../Scripts/ServerProxy/Protocol";
import { SocketId } from "../../Scripts/ServerProxy/msgID";
import { registerHttpEndpointInventoryTest, registerSocketRequestResponseTest, SocketContractCase } from "./ApiTestSupport";

const taskActivitySocketContracts: SocketContractCase[] = [
    { msgId: NetRequestCode.MainTaskReward, route: SocketId.C2S_TaskLineReward_Req, request: { id: 1001 }, requestDecode: Protocol.decodeC2S_TaskLineReward_Req, response: { show: [{ id: 10001, num: 1, gitemid: 0, guid: 0 }], level: 2, task: [{ task_id: 1001, count: 1, status: 1 }] }, responseEncode: Protocol.encodeS2C_TaskLineReward_Res },
    { msgId: NetRequestCode.activityGet, route: SocketId.C2S_ActivityGet_Req, request: {}, requestDecode: Protocol.decodeC2S_ActivityGet_Req, response: { show: [{ id: 1, season: 1, group: 1, start_time: 100, end_time: 200 }], activity_info: [{ id: 1, season: 1, season_begin: 100, season_end: 200, end_tag: 0 }] }, responseEncode: Protocol.encodeS2C_ActivityGet_Res },
];

export const taskActivityApiEndpointIds = [
    NetRequestCode.task,
    NetRequestCode.taskReward,
    NetRequestCode.MainTaskInfo,
    NetRequestCode.MainTaskReward,
    NetRequestCode.signInfo,
    NetRequestCode.signDayReward,
    NetRequestCode.signTaskReward,
    NetRequestCode.ShareInfo,
    NetRequestCode.ShareReward,
    NetRequestCode.ShareTaskReward,
    NetRequestCode.Seasonpassinfo,
    NetRequestCode.Seasonpassreward,
    NetRequestCode.Seasonpasssettlement,
    NetRequestCode.Seasonpasstaskreward,
    NetRequestCode.activityGet,
    NetRequestCode.dayseasonreward,
];

export function registerTaskActivityApiTests(): void {
    registerSocketRequestResponseTest("API-TASK-ACTIVITY-001", "Task and activity socket request/response contracts", taskActivitySocketContracts);
    registerHttpEndpointInventoryTest({ id: "API-TASK-ACTIVITY-002", title: "Task and activity HTTP endpoint inventory remains declared", ids: taskActivityApiEndpointIds, group: "task/activity" });
}
