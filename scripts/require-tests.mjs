// Playwright normally permits a green suite with skipped or expected-to-fail tests.
export default class RequireTests {
    onBegin(_config, suite) {
        this.tests = suite.allTests();
    }

    onEnd(result) {
        if (result.status !== "passed" || process.argv.includes("--list")) return;
        const incomplete = this.tests.filter(test =>
            test.expectedStatus !== "passed" || test.outcome() !== "expected" ||
            !test.results.some(attempt => attempt.status === "passed"));
        if (!this.tests.length || incomplete.length) {
            console.error("Every selected browser test must pass.", incomplete.map(test => test.title));
            return { status: "failed" };
        }
    }
}
