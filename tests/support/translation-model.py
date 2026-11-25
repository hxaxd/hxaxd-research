import argparse
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--list", action="store_true")
parser.add_argument("--model", choices=["test/translator"], required=True)
parser.add_argument("--input", type=Path)
parser.add_argument("--output", type=Path)
parser.add_argument("--malformed", action="store_true")
args = parser.parse_args()

if args.list:
    print(json.dumps({"models": [{"id": args.model, "maxTokens": 2000, "contextWindow": 32000}]}))
else:
    request = json.loads(args.input.read_text(encoding="utf-8"))
    payload = json.loads(request["prompt"])
    blocks = [{"id": block["id"], "text": block["text"] if block["preserve"] else "译文：" + block["text"]}
              for block in payload["blocks"]]
    # Responses can list blocks in any order.
    reply = "```json" if args.malformed else json.dumps({"blocks": list(reversed(blocks))})
    args.output.write_text(json.dumps({"text": reply}), encoding="utf-8")
