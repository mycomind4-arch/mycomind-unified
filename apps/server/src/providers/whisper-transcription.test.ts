import { describe, expect, it } from "vitest";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WhisperLocalProvider, verifyWhisperCheckpoint } from "./whisper-transcription.js";

describe("Whisper local provider", () => {
  it("requires a locally installed checkpoint and never downloads missing weights", async () => {
    const root = await mkdtemp(join(tmpdir(), "mycomind-whisper-test-"));
    try {
      await expect(verifyWhisperCheckpoint(root, "base")).rejects.toThrow(/will not download model weights automatically/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("rejects a checkpoint with a mismatched official checksum", async () => {
    const root = await mkdtemp(join(tmpdir(), "mycomind-whisper-test-"));
    try {
      await writeFile(join(root, "tiny.pt"), "not a real model");
      await expect(verifyWhisperCheckpoint(root, "tiny")).rejects.toThrow(/checksum does not match/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("rejects symlinked model checkpoints", async () => {
    const root = await mkdtemp(join(tmpdir(), "mycomind-whisper-test-"));
    const outside = join(root, "outside.pt");
    const modelDir = join(root, "models");
    try {
      await mkdir(modelDir);
      await writeFile(outside, "model");
      await symlink(outside, join(modelDir, "tiny.pt"));
      await expect(verifyWhisperCheckpoint(modelDir, "tiny")).rejects.toThrow(/regular, non-symlink/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("refuses unsupported media and oversized inputs before attempting Python", async () => {
    const root = await mkdtemp(join(tmpdir(), "mycomind-whisper-test-"));
    let calls = 0;
    const provider = new WhisperLocalProvider({
      modelDir: root,
      maxFileBytes: 8,
      runPython: async () => { calls += 1; },
    });
    try {
      const textPath = join(root, "notes.txt");
      const audioPath = join(root, "audio.wav");
      await writeFile(textPath, "x");
      await writeFile(audioPath, "this audio file is too large");
      await expect(provider.transcribeFile(textPath)).rejects.toThrow(/supported audio or video/);
      await expect(provider.transcribeFile(audioPath)).rejects.toThrow(/file-size limit/);
      expect(calls).toBe(0);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("validates CPU resource settings", () => {
    expect(() => new WhisperLocalProvider({ threads: 0 })).toThrow(/thread count/);
    expect(() => new WhisperLocalProvider({ timeoutMs: 100 })).toThrow(/timeout/);
  });
});
