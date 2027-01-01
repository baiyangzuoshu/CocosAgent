export type TestCaseStatus = "passed" | "failed" | "skipped";

export type TestCase = {
    id: string;
    title: string;
    run: () => void | Promise<void>;
};

export type TestCaseResult = {
    id: string;
    title: string;
    status: TestCaseStatus;
    durationMs: number;
    error?: unknown;
};

const registeredTestCases: TestCase[] = [];

export function registerTestCase(testCase: TestCase): void {
    if (registeredTestCases.some((registered) => registered.id === testCase.id)) {
        throw new Error(`Duplicate test case id: ${testCase.id}`);
    }

    registeredTestCases.push(testCase);
}

export function clearRegisteredTestCases(): void {
    registeredTestCases.length = 0;
}

export function getRegisteredTestCases(): TestCase[] {
    return registeredTestCases.slice();
}

export async function runRegisteredTestCases(filter?: (testCase: TestCase) => boolean): Promise<TestCaseResult[]> {
    const results: TestCaseResult[] = [];
    const testCases = filter ? registeredTestCases.filter(filter) : registeredTestCases.slice();

    for (const testCase of testCases) {
        const start = Date.now();
        try {
            await testCase.run();
            results.push({
                id: testCase.id,
                title: testCase.title,
                status: "passed",
                durationMs: Date.now() - start,
            });
        } catch (error) {
            results.push({
                id: testCase.id,
                title: testCase.title,
                status: "failed",
                durationMs: Date.now() - start,
                error,
            });
        }
    }

    return results;
}

export function formatTestCaseResults(results: TestCaseResult[]): string {
    const lines = results.map((result) => {
        const errorMessage = result.error instanceof Error ? ` - ${result.error.message}` : "";
        return `[${result.status.toUpperCase()}] ${result.id} ${result.title} (${result.durationMs}ms)${errorMessage}`;
    });
    const passed = results.filter((result) => result.status === "passed").length;
    const failed = results.filter((result) => result.status === "failed").length;
    const skipped = results.filter((result) => result.status === "skipped").length;

    lines.push(`Summary: ${passed} passed, ${failed} failed, ${skipped} skipped, ${results.length} total`);
    return lines.join("\n");
}
