import { util } from '../../../FrameWork/Utils/util';

export type UILabelTextValue = number | string;

export default class UILabelText {
    private constructor() {}
    private static readonly MULTIPLY_SIGN = '×';

    public static formatNumber(value: number): string {
        return util.formatToWan(value);
    }

    public static formatQuantity(value: number): string {
        return `${UILabelText.MULTIPLY_SIGN}${UILabelText.formatNumber(value)}`;
    }

    public static formatSize(width: UILabelTextValue, height: UILabelTextValue): string {
        return `${width}${UILabelText.MULTIPLY_SIGN}${height}`;
    }
}
