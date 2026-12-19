import sys
import unittest
from io import BytesIO
from zipfile import ZipFile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from statutory_resolver import (
    StatutoryResolver, StatutoryResolutionError, CaliforniaPubinfoReader, parse_statutory_citation,
)


ECFR_XML = """<?xml version="1.0"?>
<DLPSTEXTCLASS><TEXT><BODY><ECFRBRWS><AMDDATE>Sept. 9, 2026</AMDDATE><DIV1 N="1" TYPE="TITLE">
 <DIV8 N="404.1505" TYPE="SECTION">
  <HEAD>§ 404.1505 What is disability?</HEAD>
  <P>We consider you disabled under this section.</P>
 </DIV8>
</DIV1></ECFRBRWS></BODY></TEXT></DLPSTEXTCLASS>""".encode("utf-8")


class FakeTransport:
    def __init__(self, response=ECFR_XML):
        self.response = response
        self.urls = []

    def __call__(self, url, timeout):
        self.urls.append(url)
        return self.response, "Fri, 20 Nov 2026 22:22:00 GMT"




class SequenceTransport:
    def __init__(self, responses):
        self.responses = list(responses)
        self.urls = []

    def __call__(self, url, timeout):
        self.urls.append(url)
        return self.responses.pop(0), "Fri, 27 Nov 2026 14:40:47 GMT"



class StatutoryResolverTests(unittest.TestCase):
    def test_parses_us_code(self):
        c = parse_statutory_citation("42 U.S.C. § 405(a)")
        self.assertEqual((c.jurisdiction, c.source_type, c.title, c.section, c.subsection),
                         ("US", "statute", "42", "405", "(a)"))

    def test_parses_cfr(self):
        c = parse_statutory_citation("20 C.F.R. § 404.1505")
        self.assertEqual((c.source_type, c.title, c.section), ("regulation", "20", "404.1505"))

    def test_parses_california_code(self):
        c = parse_statutory_citation("Cal. Civ. Code § 1714")
        self.assertEqual((c.jurisdiction, c.code_name, c.section), ("CA", "Civil Code", "1714"))

    def test_parses_nested_subsections_and_citation_without_section_symbol(self):
        c = parse_statutory_citation("20 CFR 404.1505(a)(1)")
        self.assertEqual(c.subsection, "(a)(1)")

    def test_rejects_ambiguous_or_unsupported(self):
        with self.assertRaises(ValueError):
            parse_statutory_citation("section 405")
        with self.assertRaises(ValueError):
            parse_statutory_citation("20 C.F.R.")

    def test_resolves_ecfr_xml_section(self):
        transport = FakeTransport()
        result = StatutoryResolver(transport=transport).resolve(
            "20 C.F.R. § 404.1505", as_of="2026-12-05")
        self.assertEqual(result["status"], "retrieved_snapshot_stale_for_requested_date")
        self.assertEqual(result["section_text"]["heading"], "§ 404.1505 What is disability?")
        self.assertIn("ecfr.gov/current/title-20/section-404.1505", result["reader_url"])
        self.assertIn("consider you disabled", result["section_text"]["text"])
        self.assertIn("/bulkdata/ECFR/title-20/ECFR-title20.xml", transport.urls[0])
        self.assertEqual(result["source_content_date"], "2026-09-09")
        self.assertEqual(result["source_file_last_modified"], "Fri, 20 Nov 2026 22:22:00 GMT")
        self.assertEqual(result["status"], "retrieved_snapshot_stale_for_requested_date")


    def test_parses_real_govinfo_xml_fixture(self):
        fixture = Path(__file__).parent / "fixtures" / "ecfr-title20-404.1505.xml"
        result = StatutoryResolver._extract_ecfr_section(fixture.read_bytes(), "404.1505")
        self.assertEqual(result["content_date"], "2026-10-30")
        self.assertIn("Basic definition of disability", result["heading"])
        self.assertIn("substantial gainful activity", result["text"])

    def test_ecfr_missing_section_is_not_found(self):
        transport = FakeTransport(ECFR_XML.replace(b"404.1505", b"404.1506"))
        result = StatutoryResolver(transport=transport).resolve("20 C.F.R. § 404.1505")
        self.assertEqual(result["status"], "not_found_in_returned_title_xml")

    def test_us_code_returns_locator_not_text(self):
        result = StatutoryResolver(transport=FakeTransport()).resolve("42 U.S.C. § 405(a)")
        self.assertEqual(result["status"], "official_locator_only")
        self.assertIn("uscode.house.gov", result["source_url"])
        self.assertNotIn("section_text", result)


    def test_us_code_retrieves_current_release_text_when_requested(self):
        fixture = Path(__file__).parent / "fixtures" / "usc-title42-section405.xml"
        zipped = BytesIO()
        with ZipFile(zipped, "w") as archive:
            archive.writestr("usc42.xml", fixture.read_bytes())
        page = b"<h2>Current Release Point</h2><h3>Public Law 119-149</h3><p>All files are current through Public Law 119-149 (November 23, 2026).</p>"
        transport = SequenceTransport([page, zipped.getvalue()])
        result = StatutoryResolver(transport=transport).resolve(
            "42 U.S.C. § 405", include_text=True, as_of="2026-12-05")
        self.assertEqual(result["status"], "retrieved_release_stale_for_requested_date")
        self.assertEqual(result["source_release_point"], "119-149")
        self.assertEqual(result["source_current_through"], "2026-11-23")
        self.assertEqual(result["section_text"]["section_number"], "405")
        self.assertIn("Evidence, procedure, and certification", result["section_text"]["text"])
        self.assertEqual(len(transport.urls), 2)

    def test_california_returns_locator_not_text(self):
        result = StatutoryResolver(transport=FakeTransport()).resolve("Cal. Civ. Code § 1714")
        self.assertEqual(result["status"], "official_locator_only")
        self.assertIn("lawCode=CIV", result["source_url"])


    def test_california_pubinfo_archive_import_without_mysql(self):
        archive_path = Path(__file__).parent / "fixtures" / "california-pubinfo-sample.zip"
        with ZipFile(archive_path, "w") as archive:
            row = "1\tCIV\t1714.\tY\t2025\t1\t2025-01-01\t9001\tDIV\tTITLE\tPART\tCHAPTER\tARTICLE\tAmended by Stats. 2024, Ch. 1.\tLAW_SECTION_TBL_1.lob\tY\tuid\t2025-01-01 00:00:00\n"
            archive.writestr("LAW_SECTION_TBL.dat", row)
            archive.writestr("LAW_SECTION_TBL_1.lob", "<section><heading>Obligation of care</heading><p>Everyone is responsible for the result of his or her willful acts.</p></section>")
        result = CaliforniaPubinfoReader(str(archive_path)).lookup("CIV", "1714")
        self.assertEqual(result["status"], "retrieved_from_pubinfo_archive")
        self.assertEqual(result["candidate_count"], 1)
        self.assertIn("Everyone is responsible", result["candidate_versions"][0]["content_text"])

    def test_california_resolver_can_use_local_pubinfo_archive(self):
        archive_path = Path(__file__).parent / "fixtures" / "california-pubinfo-sample.zip"
        with ZipFile(archive_path, "w") as archive:
            row = "1\tCIV\t1714.\tY\t2025\t1\t2025-01-01\t9001\tDIV\tTITLE\tPART\tCHAPTER\tARTICLE\tHistory note\tLAW_SECTION_TBL_1.lob\tY\tuid\t2025-01-01\n"
            archive.writestr("LAW_SECTION_TBL.dat", row)
            archive.writestr("LAW_SECTION_TBL_1.lob", "<section><p>California code section fixture.</p></section>")
        result = StatutoryResolver(transport=FakeTransport()).resolve(
            "Cal. Civ. Code § 1714", california_archive_path=str(archive_path))
        self.assertEqual(result["status"], "retrieved_from_pubinfo_archive")
        self.assertIn("California code section fixture", result["pubinfo_result"]["candidate_versions"][0]["content_text"])

    def test_historical_california_not_falsely_resolved(self):
        result = StatutoryResolver(transport=FakeTransport()).resolve(
            "Cal. Civ. Code § 1714", as_of="2020-01-01")
        self.assertEqual(result["status"], "historical_version_not_resolved")

    def test_rejects_invalid_dates_and_title(self):
        with self.assertRaises(ValueError):
            StatutoryResolver(transport=FakeTransport()).resolve("20 C.F.R. § 404.1505", as_of="yesterday")
        with self.assertRaises(ValueError):
            StatutoryResolver(transport=FakeTransport()).resolve("99 C.F.R. § 1.1")

    def test_official_https_allowlist(self):
        resolver = StatutoryResolver(transport=FakeTransport())
        with self.assertRaises(StatutoryResolutionError):
            resolver._fetch("https://evil.example/anything")


if __name__ == "__main__":
    unittest.main()
