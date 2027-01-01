import UIGameMistUICtrl from '../Mist/UIGameMistUICtrl';

// 保留节点共用迷雾棋盘的操作、表现和恢复流程。
export default class UIGameMiningUICtrl extends UIGameMistUICtrl {
    protected get reverseBoardRows(): boolean {
        return true;
    }
}
