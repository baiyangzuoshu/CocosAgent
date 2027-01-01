/** 棋盘和任务页的已解锁合成器共用同一份等级说明。 */
export function formatQuickMergeTip(level: number, remaining: number): string {
    const title = `合成器<color=#E15F11>${level}级</color>`;
    const levels = level === 1 ? '1' : `1-${level}`;
    const action = `把所有<color=#E15F11>${levels}级</color>棋子合成为${level + 1}级棋子`;
    if (remaining > 0) {
        const upgrade = `再消耗<color=#E15F11>${remaining}个工具</color>升至${level + 1}级`;
        return `${title}<size=19><color=#69798B>（仅本期有效）</color></size>\n${action}\n${upgrade}`;
    }
    return `${title}（已满级）\n${action}\n<size=19><color=#69798B>仅本期活动有效</color></size>`;
}
