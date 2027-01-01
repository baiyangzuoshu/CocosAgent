export interface MainWeatherState {
    dawn: number;
    dusk: number;
    night: number;
    rain: number;
}

export type WeatherLayer = 'dawn' | 'dusk' | 'night' | 'rain';

const previews = [
    { label: '自动', minute: -1, rain: 0, phase: 'auto' },
    { label: '清晨', minute: 7 * 60, rain: 0, phase: 'dawn' },
    { label: '中午', minute: 12 * 60, rain: 0, phase: 'noon' },
    { label: '黄昏', minute: 18 * 60, rain: 0, phase: 'dusk' },
    { label: '黑夜', minute: 22 * 60, rain: 0, phase: 'night' },
    { label: '晨雨', minute: 7 * 60, rain: 1, phase: 'dawn' },
    { label: '午雨', minute: 12 * 60, rain: 1, phase: 'noon' },
    { label: '暮雨', minute: 18 * 60, rain: 1, phase: 'dusk' },
    { label: '夜雨', minute: 22 * 60, rain: 1, phase: 'night' },
] as const;

function dailyRain(date: Date, minute: number): number {
    // 同一本地日期重进主界面时必须得到相同的雨程，不能消耗玩法的随机序列。
    let seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    const draw = (): number => {
        seed = (seed * 48271) % 2147483647;
        return seed;
    };
    const count = 3 + (draw() % 3);
    const interval = (24 * 60) / count;
    const margin = 30;
    for (let i = 0; i < count; i++) {
        const duration = 10 + (draw() % 21);
        // 每段首尾各留半小时，跨午夜的两场雨也至少相隔一小时。
        const available = interval - duration - 2 * margin;
        const start = i * interval + margin + (draw() % (available + 1));
        const intensity = draw() % 2 === 0 ? 0.6 : 1;
        if (minute >= start && minute < start + duration) return intensity;
    }
    return 0;
}

export default class MainWeather {
    private mode = 0;

    public get label(): string {
        return previews[this.mode].label;
    }

    public get automatic(): boolean {
        return this.mode === 0;
    }

    public nextPreview(): void {
        this.mode = (this.mode + 1) % previews.length;
    }

    public previewLayer(layer: WeatherLayer): void {
        const current = previews[this.mode];
        const phase = layer === 'rain' ? (this.automatic ? 'noon' : current.phase) : layer;
        const rain = layer === 'rain' ? 1 : current.rain;
        const index = previews.findIndex(item => item.phase === phase && item.rain === rain);
        if (index >= 0) this.mode = index;
    }

    public sample(date: Date): MainWeatherState {
        const preview = previews[this.mode];
        const minute = this.automatic ? date.getHours() * 60 + date.getMinutes() : preview.minute;
        const rain = this.automatic ? dailyRain(date, minute) : preview.rain;
        const hour = minute / 60;
        const daylight = (start: number, end: number): number => {
            const t = Math.max(0, Math.min(1, (hour - start) / (end - start)));
            return t * t * (3 - 2 * t);
        };
        const sunrise = daylight(5.5, 6.5);
        const sunset = daylight(18.5, 19.5);
        return {
            dawn: sunrise - daylight(8.5, 10),
            dusk: daylight(16, 17.5) - sunset,
            night: 1 - sunrise + sunset,
            rain,
        };
    }
}
