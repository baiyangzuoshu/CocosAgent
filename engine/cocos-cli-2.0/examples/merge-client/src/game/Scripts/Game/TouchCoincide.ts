import { UIComponent } from '../../FrameWork/ui/UIComponent';

export default class TouchCoincide extends UIComponent {
    /**
     * 使用线性扫描法判断值所在的区间。
     * @param thresholds - 有序区间阈值数组
     * @param  value - 需要判断的数值
     * @returns - 值所在区间的起始索引。如果值小于第一个阈值，返回 -1。
     */
    public findIntervalLinearX(thresholds: number[], value: number) {
        // 处理值小于最小阈值的情况
        if (value < thresholds[0]) {
            return -1;
        }
        // 遍历阈值数组，找到第一个大于目标值的阈值，其前一个索引即为区间下标
        for (let i = 1; i < thresholds.length; i++) {
            if (value < thresholds[i]) {
                return i - 1;
            }
        }
        // 如果值大于等于最后一个阈值，则属于最后一个区间
        return -1;
    }

    public findIntervalLinearY(thresholds: number[], value: number) {
        // 处理值大于最大值情况
        if (value > thresholds[0]) {
            return -1;
        }
        // 遍历阈值数组，找到第一个大于目标值的阈值，其前一个索引即为区间下标
        for (let i = 1; i < thresholds.length; i++) {
            if (value > thresholds[i]) {
                return i - 1;
            }
        }
        // 如果值大于等于最后一个阈值，则属于最后一个区间
        return -1;
    }
}
