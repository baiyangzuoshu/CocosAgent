import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ServiceName } from '../../Config/Constant';
import { PlistConfig } from '../../Config/PlistConfig';
import { ActivityType } from '../../Config/UIName';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';

/** 只在地脉探宝的视图中优先使用专属帧，金币、体力等沿用公共图集。 */
export function getMistRewardFrame(activityId: number, itemId: number): cc.SpriteFrame | null {
    const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
    const key = String(itemId);
    if (activityId === ActivityType.MistBoard2) {
        const frame = atlas.getSpriteFrame(key, PlistConfig.synitem4_1.name);
        if (frame) return frame;
    }
    return atlas.getItemSpriteFrameByName(key);
}
