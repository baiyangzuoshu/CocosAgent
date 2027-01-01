const ROBOT_IMAGE_BASE_URL = 'https://hlddz.huanle.qq.com/img/fhead/';

/** 机器人表和服务器头像共用相对路径，完整 URL 与空值保持不变。 */
export function resolveRobotAvatarUrl(avatar: string): string {
    if (!avatar || /^https?:\/\//i.test(avatar)) return avatar;
    return `${ROBOT_IMAGE_BASE_URL}${avatar.replace(/^\/+/, '')}`;
}
