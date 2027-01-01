import { resolveRobotAvatarUrl } from '../../Config/RobotAvatar';
import type { BakingContestPlayer } from '../../DataModel/BakingContestTypes';

/** 使用服务器头像，机器人相对路径补全域名，空地址由玩家组件显示默认图。 */
export function bakingContestPlayerAppearance(player: BakingContestPlayer): { avatar: string; name: string } {
    return { avatar: player.playerKind === 2 ? resolveRobotAvatarUrl(player.avatar) : player.avatar, name: player.name };
}
