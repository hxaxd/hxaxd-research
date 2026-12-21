import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import parse_qs, urlsplit


SCRIPTS = Path(__file__).resolve().parents[2] / "src/skills/research/research-idea/paper-discovery/scripts"


class CitationCommands(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.bib = self.root / "refs.bib"

    def command(self, name, *args, key=""):
        return subprocess.run([sys.executable, "-B", SCRIPTS / name, *args],
                              cwd=self.root, capture_output=True, text=True, encoding="utf-8",
                              env={**os.environ, "OPENALEX_API_KEY": key, "PYTHONUTF8": "1"})

    def test_count_uses_resolved_keys_across_chapters_and_separates_venue_estimates_from_limits(self):
        self.bib.write_text("".join(f"@misc{{{key},title={{{key}}},year={{2024}}}}\n"
                                    for key in ("one", "two", "unused")), encoding="utf-8")
        (self.root / "paper.tex").write_text(r"\cite{one}\input{part} % \cite{unused}", encoding="utf-8")
        (self.root / "part.tex").write_text(r"\parencite[p. 3]{two,one}", encoding="utf-8")
        args = (self.bib, "--manuscript", "paper.tex", "--venue", "nature", "--report", "report.json")
        result = self.command("validate_citations.py", *args, "--max-count", "2")
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        report = json.loads((self.root / "report.json").read_text(encoding="utf-8"))
        self.assertEqual(report["reference_count"]["count"], 2)
        self.assertEqual(report["manuscript_results"]["unused_keys"], ["unused"])
        self.assertEqual(report["reference_count"]["venue_estimate"]["position"], "below")
        result = self.command("validate_citations.py", *args, "--max-count", "1")
        self.assertEqual(result.returncode, 1)
        self.assertIn("above_requested_maximum", (self.root / "report.json").read_text(encoding="utf-8"))

    def test_deduplication_preserves_key_conflicts_and_different_keys_used_for_the_same_work(self):
        entry = "@misc{key,title={First},year={2024},doi={10.1234/a}}\n"
        self.bib.write_text('@string{venue = "A"}\n' + entry * 2 + entry.replace("key", "alias") +
                            entry.replace("First", "Second").replace("1234/a", "1234/b"), encoding="utf-8")
        result = self.command("deduplicate_bibtex.py", self.bib)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('@string{venue = "A"}', result.stdout)
        self.assertEqual(result.stdout.count("@misc{key,"), 2)
        self.assertIn("@misc{alias,", result.stdout)
        self.assertIn("10.1234/b", result.stdout)

    def test_paging_selects_numbered_or_cursor_queries_without_disclosing_credentials(self):
        for query, key, mode in (("search=statistics", "", "page"),
                                 ("search=statistics", "hidden-key", "cursor"),
                                 ("search.semantic=statistical+inference", "hidden-key", "page")):
            with self.subTest(query=query, mode=mode):
                result = self.command("openalex.py", "--query", query + "&mailto=hidden-contact",
                                      "--dry-run", key=key)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertNotIn("hidden-", result.stdout + result.stderr)
                params = parse_qs(urlsplit(json.loads(result.stdout)["first_url"]).query)
                self.assertEqual(set(params) & {"page", "cursor"}, {mode})

    def test_search_results_preserve_versioned_identifiers_and_report_missing_records(self):
        source = self.root / "papers.json"
        rows = [{"DOI": "10.1234/test"}, {"arxiv_id": "1234.5678", "arxiv_id_versioned": "1234.5678v2"}]
        source.write_text(json.dumps({"records": rows}), encoding="utf-8")
        result = self.command("paper_ids.py", source)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.splitlines(), ["10.1234/test", "1234.5678v2"])
        source.write_text(json.dumps({"records": [*rows, {}]}), encoding="utf-8")
        result = self.command("paper_ids.py", source)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Record 3", result.stderr)
        self.assertEqual(result.stdout, "")
