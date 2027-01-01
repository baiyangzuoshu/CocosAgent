import { type Long } from './Protocol';

var TWO_PWR_32_DBL = 4294967296;
var TWO_PWR_63_DBL = 9223372036854775808;
var TWO_PWR_64_DBL = 18446744073709551616;
var MAX_SAFE_INTEGER = 9007199254740991;
var MIN_SAFE_INTEGER = -9007199254740991;

export type ProtoLongToNumber<T> = T extends Long
    ? number
    : T extends Array<infer U>
      ? ProtoLongToNumber<U>[]
      : T extends object
        ? { [K in keyof T]: ProtoLongToNumber<T[K]> }
        : T;

export function numberToLong(value: number): Long {
    if (!isFinite(value) || value % 1 !== 0) {
        throw new Error(`int64 must be an integer: ${value}`);
    }

    if (value > MAX_SAFE_INTEGER || value < MIN_SAFE_INTEGER) {
        throw new Error(`int64 is outside JavaScript safe integer range: ${value}`);
    }

    var bits = value >= 0 ? positiveNumberToBits(value) : negativeNumberToBits(value);
    return {
        'low': bits.low | 0,
        'high': bits.high | 0,
        'unsigned': false,
    };
}

export function encodeObject<P>(encode: (param: P) => Uint8Array, param: P): Uint8Array {
    return encode(convertNumberToLong(param) as P);
}

export function decodeObject<D>(decode: (data: Uint8Array) => D, data: Uint8Array): ProtoLongToNumber<D> {
    return convertLongToNumber(decode(data)) as ProtoLongToNumber<D>;
}

export function longToNumber(value: Long): number {
    var num = value['unsigned'] ? ulongToNumber(value) : signedLongToNumber(value);

    if (num > MAX_SAFE_INTEGER || num < MIN_SAFE_INTEGER) {
        throw new Error(`int64/uint64 is outside JavaScript safe integer range: ${num}`);
    }

    return num;
}

export function convertNumberToLong<T>(value: T): ProtoLongToNumber<T> {
    if (value === null || value === undefined) {
        return value as ProtoLongToNumber<T>;
    }

    if (typeof value === 'number') {
        return numberToLong(value) as ProtoLongToNumber<T>;
    }

    if (Array.isArray(value)) {
        const arr: unknown[] = [];
        for (var i = 0; i < value.length; i++) {
            arr[i] = convertNumberToLong(value[i]);
        }
        return arr as ProtoLongToNumber<T>;
    }

    if (typeof value === 'object') {
        const obj: Record<string, unknown> = {};
        const source = value as Record<string, unknown>;
        for (var key in source) {
            if (!Object.prototype.hasOwnProperty.call(source, key)) {
                continue;
            }
            obj[key] = convertNumberToLong(source[key]);
        }
        return obj as ProtoLongToNumber<T>;
    }

    return value as ProtoLongToNumber<T>;
}

export function convertLongToNumber<T>(value: T): ProtoLongToNumber<T> {
    if (value === null || value === undefined) {
        return value as ProtoLongToNumber<T>;
    }

    if (isLong(value)) {
        return longToNumber(value) as ProtoLongToNumber<T>;
    }

    if (Array.isArray(value)) {
        const arr: unknown[] = [];
        for (var i = 0; i < value.length; i++) {
            arr[i] = convertLongToNumber(value[i]);
        }
        return arr as ProtoLongToNumber<T>;
    }

    if (typeof value === 'object') {
        const obj: Record<string, unknown> = {};
        const source = value as Record<string, unknown>;
        for (var key in source) {
            if (!Object.prototype.hasOwnProperty.call(source, key)) {
                continue;
            }
            obj[key] = convertLongToNumber(source[key]);
        }
        return obj as ProtoLongToNumber<T>;
    }

    return value as ProtoLongToNumber<T>;
}

function isLong(value: unknown): value is Long {
    if (value === null || typeof value !== 'object') {
        return false;
    }

    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate['low'] === 'number' &&
        typeof candidate['high'] === 'number' &&
        typeof candidate['unsigned'] === 'boolean'
    );
}

function ulongToNumber(value: Long): number {
    return (value['high'] >>> 0) * TWO_PWR_32_DBL + (value['low'] >>> 0);
}

function signedLongToNumber(value: Long): number {
    var num = (value['high'] | 0) * TWO_PWR_32_DBL + (value['low'] >>> 0);
    if (num >= TWO_PWR_63_DBL) {
        num -= TWO_PWR_64_DBL;
    }
    return num;
}

function positiveNumberToBits(value: number): { low: number; high: number } {
    var low = value % TWO_PWR_32_DBL;
    var high = (value - low) / TWO_PWR_32_DBL;
    return {
        low: low >>> 0,
        high: high >>> 0,
    };
}

function negativeNumberToBits(value: number): { low: number; high: number } {
    var absBits = positiveNumberToBits(-value);
    var low = (~absBits.low + 1) >>> 0;
    var high = ~absBits.high >>> 0;

    if (low === 0) {
        high = (high + 1) >>> 0;
    }

    return {
        low,
        high,
    };
}
