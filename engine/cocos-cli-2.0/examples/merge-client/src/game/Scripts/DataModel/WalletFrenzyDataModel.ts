import { ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import ActivityBaseModel from './ActivityBaseModel';

export default class WalletFrenzyDataModel extends ActivityBaseModel {
    constructor() {
        super();
        this.activityId = ActivityType.WalletFrenzy;
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
    }

    public hasStartPopup(): boolean {
        return true;
    }
    private onShowActivityStartUI(data: { callBack?: string }): void {
        this.emitUI(UIControllerName.UIWalletFrenzyDeatil, data);
    }

    private onActivityEnd() {}
}
