export class TestAssertionError extends Error {
    public readonly expected: unknown;
    public readonly actual: unknown;

    public constructor(message: string, expected?: unknown, actual?: unknown) {
        super(message);
        this.name = "TestAssertionError";
        this.expected = expected;
        this.actual = actual;
    }
}

export function assert(condition: boolean, message: string): void {
    if (!condition) {
        throw new TestAssertionError(message);
    }
}

export function assertEqual<T>(actual: T, expected: T, message: string): void {
    if (actual !== expected) {
        throw new TestAssertionError(message, expected, actual);
    }
}

export function assertDeepEqual<T>(actual: T, expected: T, message: string): void {
    const actualJson = stableStringify(actual);
    const expectedJson = stableStringify(expected);
    if (actualJson !== expectedJson) {
        throw new TestAssertionError(message, expectedJson, actualJson);
    }
}

function stableStringify(value: unknown): string {
    if (value === undefined) {
        return "undefined";
    }
    if (value === null || typeof value !== "object") {
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        return `[${value.map(item => stableStringify(item)).join(",")}]`;
    }

    const record = value as { [key: string]: unknown };
    return `{${Object.keys(record)
        .sort()
        .map(key => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
        .join(",")}}`;
}

export function assertDefined<T>(value: T | null | undefined, message: string): T {
    if (value === null || value === undefined) {
        throw new TestAssertionError(message);
    }

    return value;
}
