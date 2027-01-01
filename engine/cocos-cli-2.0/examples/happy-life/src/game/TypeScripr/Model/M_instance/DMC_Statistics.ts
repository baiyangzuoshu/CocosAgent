/** 统计  */
export class DMC_Statistics {

    /** 实例化对象 */
    private static _New: DMC_Statistics;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMC_Statistics();
        }
        return this._New;
    }
}