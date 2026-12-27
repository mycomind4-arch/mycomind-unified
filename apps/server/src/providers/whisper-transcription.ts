import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdtemp, readFile, realpath, rm, stat } from "node:fs/promises";
import { spawn, type ChildProcess } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const WHISPER_MODEL_CHECKSUMS = {
  tiny: { file: "tiny.pt", sha256: "65147644a518d12f04e32d6f3b26facc3f8dd46e5390956a9424a650c0ce22b9" },
  base: { file: "base.pt", sha256: "ed3a0b6b1c0edf879ad9b11b1af5a0e6ab5db9205f891f668f8b0e6c6326e34e" },
  small: { file: "small.pt", sha256: "9ecf779972d90ba49c06d968637d720dd632c55bbf19d441fb42bf17a411e794" },
  medium: { file: "medium.pt", sha256: "345ae4da62f9b3d59415adc60127b97c714f32e89e936602e85993674d08dcb1" },
  "large-v3": { file: "large-v3.pt", sha256: "e5b1a55b89c1367dacf97e3e19bfd829a01529dbfdeefa8caeb59b3f1b81dadb" },
} as const;

export type WhisperModel = keyof typeof WHISPER_MODEL_CHECKSUMS;
export type WhisperTask = "transcribe" | "translate";

export interface WhisperSegment {
  start: number;
  end: number;
  text: string;
}

export interface WhisperTranscriptionResult {
  text: string;
  language: string | null;
  model: WhisperModel;
  task: WhisperTask;
  segments: WhisperSegment[];
  sourceFile: string;
}

export interface WhisperTranscriptionOptions {
  model?: WhisperModel;
  language?: string;
  task?: WhisperTask;
  durationSeconds?: number | null;
  signal?: AbortSignal;
  onProcess?: (child: ChildProcess) => void;
}

export interface WhisperProviderConfig {
  pythonExecutable?: string;
  modelDir?: string;
  timeoutMs?: number;
  maxFileBytes?: number;
  maxDurationSeconds?: number;
  threads?: number;
  runPython?: (executable: string, args: string[], options: { timeoutMs: number; signal?: AbortSignal; onProcess?: (child: ChildProcess) => void }) => Promise<void>;
}

const WORKER_PATH = fileURLToPath(new URL("./whisper-worker.py", import.meta.url));

const supportedExtensions = new Set([
  ".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".opus",
  ".mp4", ".m4v", ".mov", ".webm", ".mkv", ".avi", ".ogv",
]);

async function sha256File(path: string): Promise<string> {
  return await new Promise((resolveHash, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(path);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolveHash(hash.digest("hex")));
  });
}

export async function verifyWhisperCheckpoint(modelDir: string, model: WhisperModel): Promise<{ path: string; sha256: string }> {
  const descriptor = WHISPER_MODEL_CHECKSUMS[model];
  const path = join(resolve(modelDir), descriptor.file);
  let info;
  try {
    info = await lstat(path);
  } catch {
    throw new Error("Whisper model " + model + " is not installed at " + path + ". MycoMind will not download model weights automatically.");
  }
  if (!info.isFile() || info.isSymbolicLink()) throw new Error("Whisper checkpoint must be a regular, non-symlink file.");
  const actual = await sha256File(path);
  if (actual !== descriptor.sha256) throw new Error("Whisper checkpoint checksum does not match the official " + model + " model. Automatic re-download is blocked.");
  return { path, sha256: actual };
}

async function runPythonProcess(
  executable: string,
  args: string[],
  options: { timeoutMs: number; signal?: AbortSignal; onProcess?: (child: ChildProcess) => void },
): Promise<void> {
  if (options.signal?.aborted) throw new Error("Whisper transcription was cancelled.");
  await new Promise<void>((resolveProcess, rejectProcess) => {
    const safeEnvironmentKeys = new Set([
      "PATH", "HOME", "USER", "LOGNAME", "TMPDIR", "TMP", "TEMP", "LANG", "TERM",
      "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "USERPROFILE", "APPDATA", "LOCALAPPDATA",
    ]);
    const childEnvironment = Object.fromEntries(Object.entries(process.env).filter(([key, value]) =>
      value !== undefined && (safeEnvironmentKeys.has(key) || key.startsWith("LC_"))
    ));
    const child = spawn(executable, args, {
      shell: false,
      stdio: ["ignore", "ignore", "pipe"],
      env: {
        ...childEnvironment,
        OMP_NUM_THREADS: "2",
        MKL_NUM_THREADS: "2",
      },
    });
    options.onProcess?.(child);
    let stderr = "";
    let settled = false;
    let timedOut = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      if (error) rejectProcess(error);
      else resolveProcess();
    };
    const terminate = () => {
      child.kill("SIGTERM");
      const forceTimer = setTimeout(() => child.kill("SIGKILL"), 5_000);
      forceTimer.unref();
    };
    const abort = () => terminate();
    const timer = setTimeout(() => {
      timedOut = true;
      terminate();
    }, options.timeoutMs);
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-12_000);
    });
    child.once("error", (error) => finish(new Error("Could not start the configured Python interpreter: " + error.message)));
    child.once("close", (code) => {
      if (timedOut) return finish(new Error("Whisper transcription timed out; the process was terminated."));
      if (options.signal?.aborted) return finish(new Error("Whisper transcription was cancelled."));
      if (code !== 0) {
        const detail = stderr.trim().split("\n").slice(-5).join(" ").slice(-2000);
        const missing = /No module named ['"]?whisper|ModuleNotFoundError/i.test(detail);
        return finish(new Error(missing
          ? "The openai-whisper Python package is not installed in the configured interpreter. No package was installed."
          : "Whisper failed" + (detail ? ": " + detail : ".")));
      }
      finish();
    });
    options.signal?.addEventListener("abort", abort, { once: true });
  });
}

export class WhisperLocalProvider {
  readonly name = "whisper-local";
  private readonly pythonExecutable: string;
  private readonly modelDir: string;
  private readonly timeoutMs: number;
  private readonly maxFileBytes: number;
  private readonly maxDurationSeconds: number;
  private readonly threads: number;
  private readonly runPython: NonNullable<WhisperProviderConfig["runPython"]>;

  constructor(config: WhisperProviderConfig = {}) {
    this.pythonExecutable = config.pythonExecutable || process.env.MYCOMIND_PYTHON || "python3";
    this.modelDir = resolve(config.modelDir || process.env.MYCOMIND_WHISPER_MODEL_DIR || join(homedir(), ".cache", "whisper"));
    this.timeoutMs = config.timeoutMs ?? 30 * 60 * 1000;
    this.maxFileBytes = config.maxFileBytes ?? 512 * 1024 * 1024;
    this.maxDurationSeconds = config.maxDurationSeconds ?? 2 * 60 * 60;
    this.threads = config.threads ?? 2;
    this.runPython = config.runPython ?? runPythonProcess;
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 10_000 || this.timeoutMs > 60 * 60 * 1000) throw new Error("Whisper timeout must be between 10 seconds and 60 minutes.");
    if (!Number.isInteger(this.maxFileBytes) || this.maxFileBytes < 1 || this.maxFileBytes > 2 * 1024 * 1024 * 1024) throw new Error("Whisper file limit is invalid.");
    if (!Number.isInteger(this.maxDurationSeconds) || this.maxDurationSeconds < 1 || this.maxDurationSeconds > 4 * 60 * 60) throw new Error("Whisper duration limit is invalid.");
    if (!Number.isInteger(this.threads) || this.threads < 1 || this.threads > 8) throw new Error("Whisper CPU thread count must be between 1 and 8.");
  }

  async transcribeFile(filePath: string, options: WhisperTranscriptionOptions = {}): Promise<WhisperTranscriptionResult> {
    const model = options.model ?? "base";
    if (!(model in WHISPER_MODEL_CHECKSUMS)) throw new Error("Unsupported Whisper model.");
    const task = options.task ?? "transcribe";
    if (task !== "transcribe" && task !== "translate") throw new Error("Unsupported Whisper task.");
    const language = options.language?.trim();
    if (language && (!/^[A-Za-z][A-Za-z -]{0,31}$/.test(language))) throw new Error("Language must be a short language code or name.");
    if (options.durationSeconds != null && (!Number.isFinite(options.durationSeconds) || options.durationSeconds < 0 || options.durationSeconds > this.maxDurationSeconds)) {
      throw new Error("Audio/video duration exceeds the configured Whisper limit.");
    }
    const initial = await lstat(filePath);
    if (initial.isSymbolicLink() || !initial.isFile()) throw new Error("Whisper input must be a regular, non-symlink media file.");
    const actualPath = await realpath(filePath);
    const info = await stat(actualPath);
    if (info.size <= 0 || info.size > this.maxFileBytes) throw new Error("Whisper input is empty or exceeds the configured file-size limit.");
    if (!supportedExtensions.has(extname(actualPath).toLowerCase())) throw new Error("Whisper input must be a supported audio or video file.");
    if (options.signal?.aborted) throw new Error("Whisper transcription was cancelled.");

    await verifyWhisperCheckpoint(this.modelDir, model);
    const outputDir = await mkdtemp(join(tmpdir(), "mycomind-whisper-"));
    const outputPath = join(outputDir, "transcript.json");
    try {
      const args = [
        WORKER_PATH, model, this.modelDir, actualPath, outputPath,
        language || "", task, String(this.threads),
      ];
      await this.runPython(this.pythonExecutable, args, {
        timeoutMs: this.timeoutMs,
        ...(options.signal ? { signal: options.signal } : {}),
        ...(options.onProcess ? { onProcess: options.onProcess } : {}),
      });
      const outputInfo = await stat(outputPath);
      if (!outputInfo.isFile() || outputInfo.size <= 0 || outputInfo.size > 16 * 1024 * 1024) throw new Error("Whisper output is empty or exceeds the transcript-size limit.");
      const parsed = JSON.parse(await readFile(outputPath, "utf8")) as Record<string, unknown>;
      if (typeof parsed.text !== "string") throw new Error("Whisper returned an invalid transcript.");
      const segments = Array.isArray(parsed.segments) ? parsed.segments.slice(0, 100_000).flatMap((value) => {
        if (!value || typeof value !== "object") return [];
        const segment = value as Record<string, unknown>;
        if (typeof segment.start !== "number" || typeof segment.end !== "number" || typeof segment.text !== "string") return [];
        return [{ start: segment.start, end: segment.end, text: segment.text.slice(0, 4000) }];
      }) : [];
      return {
        text: parsed.text.slice(0, 2_000_000),
        language: typeof parsed.language === "string" ? parsed.language : null,
        model,
        task,
        segments,
        sourceFile: actualPath,
      };
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  }
}
