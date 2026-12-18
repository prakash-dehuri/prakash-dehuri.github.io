import { execFileSync } from "node:child_process";
import { lstatSync } from "node:fs";

// Include new source files without descending into ignored drafts, dependencies or reports.
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard",
    "--", "*.js", "*.mjs", "*.cjs"], { encoding: "utf8" }).split("\0").filter(Boolean);

if (!files.length) throw new Error("Run the syntax check from the portfolio checkout.");
for (const file of files) {
    if (!lstatSync(file).isFile()) throw new Error("Refusing to follow a source symlink.");
    console.log("Checking", file);
    execFileSync(process.execPath, ["--check", "./" + file], { stdio: "inherit" });
}
