import { spawn } from "child_process";
import path from "path";

export async function POST(request) {
    try {
        const body = await request.json();

        const { repositoryUrl, task } = body;

        if (!repositoryUrl?.trim() || !task?.trim()) {
            return Response.json(
                {
                    success: false,
                    error: "Repository URL and task are required.",
                },
                { status: 400 }
            );
        }

        const projectRoot = path.resolve(process.cwd(), "..");

        const pythonExecutable =
            process.platform === "win32"
                ? path.join(
                    projectRoot,
                    ".venv",
                    "Scripts",
                    "python.exe"
                )
                : path.join(
                    projectRoot,
                    ".venv",
                    "bin",
                    "python"
                );

        const python = spawn(
            pythonExecutable,
            [
                "-m",
                "app.main",
                repositoryUrl.trim(),
                task.trim(),
            ],
            {
                cwd: projectRoot,
                env: {
                    ...process.env,
                    PYTHONUNBUFFERED: "1",
                },
            }
        );

        let output = "";
        let errorOutput = "";

        python.stdout.on("data", (data) => {
            output += data.toString();
        });

        python.stderr.on("data", (data) => {
            errorOutput += data.toString();
        });

        const exitCode = await new Promise((resolve, reject) => {
            python.on("error", reject);

            python.on("close", (code) => {
                resolve(code);
            });
        });

        if (exitCode !== 0) {
            return Response.json(
                {
                    success: false,
                    result: output,
                    error:
                        errorOutput ||
                        output ||
                        "Autonomous engineer failed.",
                    status: "failed",
                    exitCode,
                },
                { status: 500 }
            );
        }

        return Response.json({
            success: true,
            result: output,
            output,
            status: "completed",
            model: extractModel(output),
            diff: extractDiff(output),
        });

    } catch (error) {
        console.error("Autonomous engineer error:", error);

        return Response.json(
            {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "Unknown server error.",
                status: "failed",
            },
            { status: 500 }
        );
    }
}


function extractModel(output) {
    const match = output.match(
        /Model used:\s*(.+)/
    );

    return match
        ? match[1].trim()
        : "Unknown";
}


function extractDiff(output) {
    const marker = "GIT DIFF";

    const index = output.lastIndexOf(marker);

    if (index === -1) {
        return "";
    }

    return output
        .slice(index)
        .replace(/^[\s\S]*?GIT DIFF/, "")
        .trim();
}