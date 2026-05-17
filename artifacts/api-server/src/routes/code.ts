import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  GenerateCodeBody,
  GenerateProjectBody,
  FixCodeBody,
  ExplainCodeBody,
  RunCodeBody,
} from "@workspace/api-zod";

const codeRouter = Router();

const SUPPORTED_LANGUAGES = [
  { id: "python", name: "Python", monacoLang: "python" },
  { id: "javascript", name: "JavaScript", monacoLang: "javascript" },
  { id: "typescript", name: "TypeScript", monacoLang: "typescript" },
  { id: "java", name: "Java", monacoLang: "java" },
  { id: "c", name: "C", monacoLang: "c" },
  { id: "cpp", name: "C++", monacoLang: "cpp" },
  { id: "go", name: "Go", monacoLang: "go" },
  { id: "rust", name: "Rust", monacoLang: "rust" },
  { id: "php", name: "PHP", monacoLang: "php" },
  { id: "ruby", name: "Ruby", monacoLang: "ruby" },
  { id: "swift", name: "Swift", monacoLang: "swift" },
  { id: "kotlin", name: "Kotlin", monacoLang: "kotlin" },
  { id: "bash", name: "Bash", monacoLang: "shell" },
  { id: "sql", name: "SQL", monacoLang: "sql" },
  { id: "r", name: "R", monacoLang: "r" },
];

// Judge0 language IDs for execution
const JUDGE0_LANG_IDS: Record<string, number> = {
  python: 71,
  javascript: 63,
  typescript: 74,
  java: 62,
  c: 50,
  cpp: 54,
  go: 60,
  rust: 73,
  php: 68,
  ruby: 72,
  swift: 83,
  kotlin: 78,
  bash: 46,
  sql: 82,
  r: 80,
};

codeRouter.get("/code/languages", (req, res) => {
  res.json(SUPPORTED_LANGUAGES);
});

codeRouter.post("/code/generate-project", async (req, res) => {
  const parsed = GenerateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { prompt, language } = parsed.data;

  try {
    // Step 1: Plan the file structure
    const planCompletion = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 8192,
      messages: [
        {
          role: "system",
          content: `You are a senior ${language} developer. Given a project description, generate a complete multi-file project.

Return a JSON object in this exact format:
{
  "description": "Brief description of what was built",
  "entryFile": "path/to/main/entry/file",
  "files": [
    {
      "path": "relative/path/to/file.ext",
      "content": "full file content here",
      "language": "${language}"
    }
  ]
}

Rules:
- Generate 3-8 files depending on project complexity
- Each file must be complete and functional
- Files must be properly connected/imported
- Use proper folder structure (e.g. src/, tests/, etc.)
- The entryFile must be a file in the files array
- Return ONLY valid JSON, no markdown, no backticks
- File contents must be complete, working code`,
        },
        {
          role: "user",
          content: `Create a complete ${language} project for: ${prompt}`,
        },
      ],
    });

    const content = planCompletion.choices[0]?.message?.content ?? "{}";
    
    let projectData: {
      description?: string;
      entryFile?: string;
      files?: Array<{ path: string; content: string; language: string }>;
    } = {};

    try {
      // Try to parse JSON, strip markdown if present
      const cleaned = content.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim();
      projectData = JSON.parse(cleaned);
    } catch {
      // If JSON parsing fails, return a single-file fallback
      projectData = {
        description: `Generated ${language} project`,
        entryFile: `main.${language === "python" ? "py" : language === "javascript" ? "js" : language === "typescript" ? "ts" : language}`,
        files: [
          {
            path: `main.${language === "python" ? "py" : language === "javascript" ? "js" : language === "typescript" ? "ts" : language}`,
            content: content,
            language,
          },
        ],
      };
    }

    const files = projectData.files ?? [];
    const entryFile = projectData.entryFile ?? (files[0]?.path ?? "main.py");
    const description = projectData.description ?? `Generated ${language} project`;

    return res.json({ files, entryFile, description });
  } catch (err) {
    req.log.error({ err }, "Failed to generate project");
    return res.status(500).json({ error: "Failed to generate project" });
  }
});

codeRouter.post("/code/generate", async (req, res) => {
  const parsed = GenerateCodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { prompt, language } = parsed.data;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 8192,
      messages: [
        {
          role: "system",
          content: `You are an expert ${language} programmer. Generate clean, well-commented code based on the user's request. Return ONLY the code without any markdown code blocks, explanations, or backticks. Just pure code.`,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const code = completion.choices[0]?.message?.content ?? "";

    return res.json({ code, explanation: null });
  } catch (err) {
    req.log.error({ err }, "Failed to generate code");
    return res.status(500).json({ error: "Failed to generate code" });
  }
});

codeRouter.post("/code/fix", async (req, res) => {
  const parsed = FixCodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { code, language, error } = parsed.data;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 8192,
      messages: [
        {
          role: "system",
          content: `You are an expert ${language} debugger. Fix the code and return ONLY the corrected code without any markdown code blocks, backticks, or explanations. Just pure fixed code.`,
        },
        {
          role: "user",
          content: error
            ? `Fix this ${language} code that has the following error:\n\nError: ${error}\n\nCode:\n${code}`
            : `Fix any bugs or issues in this ${language} code:\n\n${code}`,
        },
      ],
    });

    const fixedCode = completion.choices[0]?.message?.content ?? "";

    // Get explanation of what was fixed
    const explainCompletion = await openai.chat.completions.create({
      model: "gpt-5-nano",
      max_completion_tokens: 512,
      messages: [
        {
          role: "user",
          content: `Briefly explain in 1-3 sentences what was fixed in this code. Original error: ${error ?? "bugs/issues"}`,
        },
      ],
    });

    const explanation =
      explainCompletion.choices[0]?.message?.content ?? null;

    return res.json({ code: fixedCode, explanation });
  } catch (err) {
    req.log.error({ err }, "Failed to fix code");
    return res.status(500).json({ error: "Failed to fix code" });
  }
});

codeRouter.post("/code/explain", async (req, res) => {
  const parsed = ExplainCodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { code, language } = parsed.data;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 2048,
      messages: [
        {
          role: "system",
          content: `You are an expert ${language} programmer and teacher. Explain code clearly and concisely.`,
        },
        {
          role: "user",
          content: `Explain what this ${language} code does, how it works, and any important concepts used:\n\n${code}`,
        },
      ],
    });

    const explanation = completion.choices[0]?.message?.content ?? "";

    return res.json({ explanation });
  } catch (err) {
    req.log.error({ err }, "Failed to explain code");
    return res.status(500).json({ error: "Failed to explain code" });
  }
});

codeRouter.post("/code/run", async (req, res) => {
  const parsed = RunCodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { code, language, stdin } = parsed.data;

  const langId = JUDGE0_LANG_IDS[language];
  if (!langId) {
    return res.status(400).json({ error: `Language '${language}' is not supported for execution` });
  }

  try {
    // Submit to Judge0 public API
    const submitResponse = await fetch(
      "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-RapidAPI-Host": "judge0-ce.p.rapidapi.com",
          "X-RapidAPI-Key": process.env.RAPIDAPI_KEY ?? "demo",
        },
        body: JSON.stringify({
          source_code: code,
          language_id: langId,
          stdin: stdin ?? "",
        }),
      }
    );

    if (!submitResponse.ok) {
      throw new Error(`Judge0 API error: ${submitResponse.status}`);
    }

    const result = (await submitResponse.json()) as {
      stdout?: string;
      stderr?: string;
      compile_output?: string;
      status?: { description: string };
      time?: string;
      exit_code?: number;
    };

    const stdout = result.stdout ?? "";
    const stderr = result.stderr ?? result.compile_output ?? "";
    const statusDesc = result.status?.description ?? "Unknown";

    let status: "success" | "error" | "timeout";
    if (statusDesc === "Accepted") {
      status = "success";
    } else if (statusDesc.toLowerCase().includes("time")) {
      status = "timeout";
    } else {
      status = "error";
    }

    return res.json({
      stdout,
      stderr,
      status,
      exitCode: result.exit_code ?? null,
      time: result.time ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to run code");

    // Fallback: use AI to simulate execution output for non-executable environments
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5-nano",
        max_completion_tokens: 1024,
        messages: [
          {
            role: "system",
            content: `You are a ${language} interpreter. Simulate what would happen if this code was executed. Return JSON with format: {"stdout": "...", "stderr": "...", "status": "success|error", "note": "simulated"}. Return ONLY valid JSON, nothing else.`,
          },
          {
            role: "user",
            content: `Execute this ${language} code:\n${code}${stdin ? `\nStdin: ${stdin}` : ""}`,
          },
        ],
      });

      const content = completion.choices[0]?.message?.content ?? "{}";
      let simulated: {
        stdout?: string;
        stderr?: string;
        status?: string;
        note?: string;
      } = {};
      try {
        simulated = JSON.parse(content);
      } catch {
        simulated = { stdout: content, stderr: "", status: "success" };
      }

      return res.json({
        stdout: (simulated.stdout ?? "") + (simulated.note ? `\n[${simulated.note}]` : ""),
        stderr: simulated.stderr ?? "",
        status: simulated.status === "error" ? "error" : "success",
        exitCode: null,
        time: null,
      });
    } catch (fallbackErr) {
      req.log.error({ fallbackErr }, "AI fallback also failed");
      return res.status(500).json({ error: "Failed to run code" });
    }
  }
});

export default codeRouter;
