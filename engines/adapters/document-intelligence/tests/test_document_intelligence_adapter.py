import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from document_intelligence_adapter import DoclingAdapter, DocumentIntelligenceError


class FakeDocument:
    pages = {1: object(), 2: object()}
    def export_to_markdown(self):
        return "# Extracted\\nA paragraph."
    def export_to_dict(self):
        return {"name": "fixture", "texts": ["A paragraph."]}


class FakeConverter:
    def __init__(self):
        self.calls = []
    def convert(self, source, **kwargs):
        self.calls.append((source, kwargs))
        return SimpleNamespace(
            document=FakeDocument(),
            status=SimpleNamespace(value="success"),
            errors=[]
        )


class AdapterTests(unittest.TestCase):
    def test_normalizes_docling_result_and_passes_limits(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sample.pdf"
            path.write_bytes(b"%PDF-test")
            converter = FakeConverter()
            result = DoclingAdapter(converter, max_file_bytes=1024, max_pages=12).convert_file(path)
            self.assertEqual(result.status, "success")
            self.assertEqual(result.page_count, 2)
            self.assertIn("# Extracted", result.markdown)
            self.assertEqual(result.document["name"], "fixture")
            self.assertEqual(converter.calls[0][1]["max_file_size"], 1024)
            self.assertEqual(converter.calls[0][1]["max_num_pages"], 12)

    def test_rejects_oversized_input_before_conversion(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "large.pdf"
            path.write_bytes(b"12345")
            with self.assertRaises(DocumentIntelligenceError):
                DoclingAdapter(FakeConverter(), max_file_bytes=4).convert_file(path)

    def test_missing_file_fails(self):
        with self.assertRaises(FileNotFoundError):
            DoclingAdapter(FakeConverter()).convert_file("/no/such/file.pdf")

    def test_requires_positive_limits(self):
        with self.assertRaises(ValueError):
            DoclingAdapter(max_pages=0)


if __name__ == "__main__":
    unittest.main()
