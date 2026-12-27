import json
import sys
import urllib.request


def deny_model_download(*args, **kwargs):
    raise RuntimeError(
        "MyCoMind blocks automatic Whisper model downloads; "
        "install the verified checkpoint locally first."
    )


urllib.request.urlopen = deny_model_download

import torch
import whisper


def main():
    if len(sys.argv) != 8:
        raise SystemExit("Expected model, model directory, input, output, language, task and thread count.")

    model_name, model_dir, audio_path, output_path, language, task, threads = sys.argv[1:8]
    torch.set_num_threads(int(threads))
    model = whisper.load_model(model_name, device="cpu", download_root=model_dir)
    result = whisper.transcribe(
        model,
        audio_path,
        language=language or None,
        task=task,
        fp16=False,
        verbose=False,
    )
    with open(output_path, "w", encoding="utf-8") as output:
        json.dump(result, output, ensure_ascii=False)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
