import { util } from '../../FrameWork/Utils/util';

export interface ILog {
    c: string /** class name */;
    f: string /** function name */;
    m: unknown /** any messages */;
}

export const Log: Record<string, unknown> = {
    INFO: (log: ILog) => {
        util.Log(`[INFO] ${log.c} ${log.f} - ${String(log.m)}`);
        if (typeof log.m === 'object') console.dir(log.m);
    },
    DEBUG: (log: ILog) => {
        util.Log(`[DEBUG] ${log.c} ${log.f} - ${String(log.m)}`);
        if (typeof log.m === 'object') console.dir(log.m);
    },
    ERROR: (log: ILog) => {
        console.error(`[ERROR] ${log.c} ${log.f} - ${String(log.m)}`);
        if (typeof log.m === 'object') console.dir(log.m);
    },
};
