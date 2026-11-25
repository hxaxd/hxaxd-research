"""Native command workflow for OCR, whole-document translation and rendering."""
import argparse
import json
import math
import os
from pathlib import Path
import subprocess
import sys
from tempfile import mkdtemp

from documents import blocks, load, load_document, normalize, render_document, render_markdown, save, translations

def run(command):
    subprocess.run([str(part) for part in command], check=True)


def ocr(config, source, output, title):
    output = Path(output).resolve()
    raw = output / "ocr"
    raw.mkdir(parents=True, exist_ok=True)
    source = Path(source).resolve(strict=True)
    installed = load(Path(config["ocrRoot"]) / "installation.json")
    def input_path(file):
        if os.name != "nt":
            return str(file)
        return f"/mnt/{file.drive[0].lower()}/{file.as_posix()[3:]}"
    run(installed["command"] + ["--input", input_path(source), "--save_path", input_path(raw)])
    return normalize(source, raw, output, title)


def translation_source(document, target, selected=None):
    selected = blocks(document) if selected is None else selected
    return {"title": document["title"], "target": target,
            "blocks": [{key: block[key] for key in ("id", "label", "text", "preserve")} for block in selected]}


def system_prompt(config, target):
    return (Path(config["templateDir"]) / "app/translation/prompts/blocks.md").read_text(encoding="utf-8").replace("{{target}}", target)


def prepare(system, document, target, instructions="", glossary="", selected=None, context=None, previous=None):
    payload = {**translation_source(document, target, selected), "instructions": instructions, "glossary": glossary}
    if context:
        payload["context"] = [{"id": block["id"], "text": block["text"]} for block in context]
    if previous:
        payload["previousTranslations"] = previous[-2:]
    return {"system": system, "prompt": json.dumps(payload, ensure_ascii=False)}


def estimate(request):
    text = request["system"] + request["prompt"]
    ascii_count = sum(char.isascii() for char in text)
    return math.ceil(ascii_count / 3 + (len(text) - ascii_count) * 1.5)


def next_batch(system, document, target, instructions, glossary, model, source, first, previous):
    best = None
    for end in range(first + 1, len(source) + 1):
        selected = source[first:end]
        context = source[max(0, first - 2):first] + source[end:end + 2]
        request = prepare(system, document, target, instructions, glossary, selected, context, previous)
        text = "".join(item["text"] for item in selected)
        ascii_count = sum(char.isascii() for char in text)
        output_budget = math.ceil(ascii_count / 2 + (len(text) - ascii_count) * 2) + len(selected) * 32 + 512
        capacity = min(model["maxTokens"], model["contextWindow"] - estimate(request) - 1024)
        if output_budget > capacity and end == first + 1 and (context or previous):
            request = prepare(system, document, target, instructions, glossary, selected)
            capacity = min(model["maxTokens"], model["contextWindow"] - estimate(request) - 1024)
        if output_budget > capacity:
            break
        request["maxTokens"] = capacity
        best = selected, request
    if best is None:
        raise ValueError(f"块 {source[first]['id']} 与上下文超过模型容量；请拆分译块或改选更大容量的模型")
    return best


def read_translated_batch(response_file, batch):
    raw = load(response_file)["text"]
    if not isinstance(raw, str):
        raise ValueError("模型输出缺少译文文本")
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.partition("\n")[2].rsplit("```", 1)[0].strip()
    by_id = translations(batch, json.loads(raw))
    return [{"id": block["id"], "text": by_id[block["id"]]} for block in batch]


def translate(config, document, target, model_id, output, instructions, glossary):
    output = Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    final_file = output / "translations.json"
    if final_file.exists():
        archive = Path(mkdtemp(prefix="previous-", dir=output)) / final_file.name
        try:
            final_file.rename(archive)
        except FileNotFoundError:
            archive.parent.rmdir()
    run_dir = Path(mkdtemp(prefix="run-", dir=output))
    source = translation_source(document, target)
    result = []
    partial_file = run_dir / "partial-translations.json"
    save(partial_file, {"source": source, "blocks": result})
    catalog_file = run_dir / "models.json"
    catalog = subprocess.run(config["modelsCommand"] + ["--list", "--model", model_id], check=True, capture_output=True, text=True, encoding="utf-8")
    catalog_file.write_text(catalog.stdout, encoding="utf-8")
    models = json.loads(catalog.stdout)
    model = next((item for item in models["models"] if item["id"] == model_id), None)
    if model is None:
        raise ValueError(f"所选模型不可用：{model_id}；供应商状态见 {catalog_file}")
    all_blocks = blocks(document)
    system = system_prompt(config, target)
    first = index = 0
    while first < len(all_blocks):
        batch, request = next_batch(system, document, target, instructions, glossary, model, all_blocks, first, result)
        request_file = run_dir / f"request-{index + 1:03}.json"
        response_file = run_dir / f"response-{index + 1:03}.json"
        save(request_file, request)
        print(json.dumps({"batch": index + 1, "firstBlock": first + 1, "blocks": len(batch)}), flush=True)
        run(config["modelsCommand"] + ["--model", model_id, "--input", str(request_file), "--output", str(response_file)])
        try:
            result.extend(read_translated_batch(response_file, batch))
        except (OSError, ValueError, KeyError, TypeError) as error:
            raise ValueError(f"批次 {index + 1} 的模型输出需要修复：{response_file}；{error}。已完成译块保存在 {partial_file}") from error
        first += len(batch)
        index += 1
        save(partial_file, {"source": source, "blocks": result})
    partial_file.replace(final_file)
    return {item["id"]: item["text"] for item in result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", help="Explicit pipeline configuration; defaults to the application's configuration")
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ["ocr", "pdf"]:
        command = commands.add_parser(name)
        command.add_argument("--input", required=True)
        command.add_argument("--output", required=True)
        command.add_argument("--title", default="")
    for name in ["prepare", "translate", "render"]:
        command = commands.add_parser(name)
        command.add_argument("--document", required=True)
        command.add_argument("--output", required=True)
    for name in ["prepare", "translate", "render", "pdf"]:
        command = commands.choices[name]
        command.add_argument("--target", required=True)
    for name in ["prepare", "translate", "pdf"]:
        command = commands.choices[name]
        command.add_argument("--instructions", help="UTF-8 text file")
        command.add_argument("--glossary", help="UTF-8 terminology file")
    for name in ["translate", "pdf"]:
        commands.choices[name].add_argument("--model", required=True)
    commands.choices["render"].add_argument("--translations", required=True)
    for name in ["render", "pdf"]:
        commands.choices[name].add_argument("--layout", action="store_true")
    command = commands.add_parser("render-markdown")
    command.add_argument("--input", required=True)
    command.add_argument("--output", required=True)
    command.add_argument("--title", default="")
    command.add_argument("--target", required=True)
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[3]
    resolved = subprocess.run(["node", str(project / "src/app/config.mjs")],
                              check=True, capture_output=True, text=True, encoding="utf-8")
    settings = json.loads(resolved.stdout)
    config = {"ocrRoot": settings["ocrDir"], "texRoot": settings["texDir"],
              "templateDir": settings["templateDir"], "katex": str(project / "node_modules/katex/dist"),
              "modelsCommand": settings["translation"]["modelsCommand"]}
    if args.config:
        config.update(load(args.config))
    if args.command == "render-markdown":
        render_markdown(config, args.input, args.output, args.title, args.target)
        return
    if args.command in {"ocr", "pdf"}:
        document = ocr(config, args.input, args.output, args.title)
        if args.command == "ocr":
            return
    else:
        document = load_document(args.document)
    if args.command in {"prepare", "translate", "pdf"}:
        instructions = Path(args.instructions).read_text(encoding="utf-8-sig") if args.instructions else ""
        glossary = Path(args.glossary).read_text(encoding="utf-8-sig") if args.glossary else ""
        if args.command == "prepare":
            save(args.output, prepare(system_prompt(config, args.target), document, args.target, instructions, glossary))
            return
        translated = translate(config, document, args.target, args.model, args.output, instructions, glossary)
        if args.command == "translate":
            return
    else:
        result = load(args.translations)
        if "source" in result and result["source"] != translation_source(document, args.target):
            raise ValueError("译文与当前原文或目标语言不匹配，请重新翻译")
        translated = translations(blocks(document), result)
    render_document(config, document, translated, args.output, args.target)
    if args.layout:
        from layout import render_layout
        render_layout(config, document, translated, Path(args.output).resolve())
    print(json.dumps({"output": str(Path(args.output).resolve())}), flush=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
