import UIGameMistUICtrl from '../Mist/UIGameMistUICtrl';

export default class UIGameMist2UICtrl extends UIGameMistUICtrl {
    protected get reverseBoardRows(): boolean {
        return true;
    }

    protected get footerBoardGap(): number {
        return 25;
    }
}
