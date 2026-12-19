"""Statutory citation parsing and official-source resolution.

Only the eCFR provider currently retrieves statutory text. U.S. Code and
California providers produce authoritative source locators, not verified text.
"""
from __future__ import annotations

import re
import os
import csv
import ssl
from io import BytesIO, TextIOWrapper
from pathlib import PurePosixPath
from zipfile import BadZipFile, ZipFile
from dataclasses import asdict, dataclass
from datetime import date, datetime, timezone
from html import unescape
from typing import Any, Callable
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET


class StatutoryResolutionError(RuntimeError):
    pass


@dataclass(frozen=True)
class StatutoryCitation:
    jurisdiction: str
    source_type: str
    title: str | None
    section: str
    subsection: str | None
    code_name: str
    original_text: str


CA_CODES = {
    "CIV": "Civil Code",
    "CCP": "Code of Civil Procedure",
    "PEN": "Penal Code",
    "GOV": "Government Code",
    "WIC": "Welfare and Institutions Code",
    "FAM": "Family Code",
    "PROB": "Probate Code",
    "EVID": "Evidence Code",
    "LAB": "Labor Code",
    "INS": "Insurance Code",
    "VEH": "Vehicle Code",
    "HSC": "Health and Safety Code",
    "BPC": "Business and Professions Code",
    "CORP": "Corporations Code",
    "EDC": "Education Code",
    "FGC": "Fish and Game Code",
    "FAC": "Food and Agricultural Code",
    "PRC": "Public Resources Code",
    "RTC": "Revenue and Taxation Code",
    "SHC": "Streets and Highways Code",
    "UIC": "Unemployment Insurance Code",
    "WAT": "Water Code",
}


def _clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def parse_statutory_citation(text: str) -> StatutoryCitation:
    raw = _clean(text)
    uscode = re.fullmatch(
        r"(?P<title>\d+)\s+U\.?\s*S\.?\s*C\.?\s*(?:§{1,2}\s*)?"
        r"(?P<section>[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)(?P<subs>(?:\([a-zA-Z0-9]+\))*)",
        raw, flags=re.I,
    )
    if uscode:
        return StatutoryCitation(
            "US", "statute", uscode.group("title"), uscode.group("section"),
            uscode.group("subs") or None, "United States Code", raw,
        )
    cfr = re.fullmatch(
        r"(?P<title>\d+)\s+C\.?\s*F\.?\s*R\.?\s*(?:§{1,2}\s*)?"
        r"(?P<section>[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)(?P<subs>(?:\([a-zA-Z0-9]+\))*)",
        raw, flags=re.I,
    )
    if cfr:
        return StatutoryCitation(
            "US", "regulation", cfr.group("title"), cfr.group("section"),
            cfr.group("subs") or None, "Code of Federal Regulations", raw,
        )
    california = re.fullmatch(
        r"(?P<code>[A-Za-z. &]+?)\s+(?:(?:§{1,2}\s*)?)?(?P<section>[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)"
        r"(?P<subs>(?:\([a-zA-Z0-9]+\))*)",
        raw,
    )
    if california:
        code_text = _clean(california.group("code")).upper().replace(".", "")
        code_text = re.sub(r"^CAL\s+", "", code_text)
        aliases = {
            "CIVIL CODE": "CIV", "CIV CODE": "CIV", "CIV": "CIV",
            "CODE OF CIVIL PROCEDURE": "CCP", "CODE CIV PROC": "CCP", "CCP": "CCP",
            "PENAL CODE": "PEN", "PEN CODE": "PEN", "PEN": "PEN",
            "GOVERNMENT CODE": "GOV", "GOV CODE": "GOV", "GOV": "GOV",
            "WELFARE AND INSTITUTIONS CODE": "WIC", "WELF INST CODE": "WIC",
            "WELF & INST CODE": "WIC", "WIC": "WIC",
            "FAMILY CODE": "FAM", "FAM CODE": "FAM", "FAM": "FAM",
            "PROBATE CODE": "PROB", "PROB CODE": "PROB", "PROB": "PROB",
            "EVIDENCE CODE": "EVID", "EVID CODE": "EVID", "EVID": "EVID",
            "LABOR CODE": "LAB", "LAB CODE": "LAB", "LAB": "LAB",
            "VEHICLE CODE": "VEH", "VEH CODE": "VEH", "VEH": "VEH",
            "HEALTH AND SAFETY CODE": "HSC", "HEALTH & SAFETY CODE": "HSC", "HSC": "HSC",
            "REVENUE AND TAXATION CODE": "RTC", "REV & TAX CODE": "RTC", "RTC": "RTC",
            "BUSINESS AND PROFESSIONS CODE": "BPC", "BUS & PROF CODE": "BPC", "BPC": "BPC",
            "INSURANCE CODE": "INS", "INS CODE": "INS", "INS": "INS",
        }
        code = aliases.get(code_text)
        if code:
            return StatutoryCitation(
                "CA", "statute", None, california.group("section"),
                california.group("subs") or None, CA_CODES[code], raw,
            )
    raise ValueError(f"Unsupported or ambiguous statutory citation: {text!r}")


class CaliforniaPubinfoReader:
    """Read California Legislative Information PUBINFO ZIP exports without MySQL."""

    LAW_SECTION_COLUMNS = (
        "id", "law_code", "section_num", "op_status", "op_chapter",
        "op_section", "effective_date", "law_section_version_id",
        "division", "title", "part", "chapter", "article", "history",
        "content_lob", "active_flag", "trans_uid", "trans_update",
    )

    def __init__(self, archive_path: str):
        self.archive_path = archive_path

    @staticmethod
    def _section_key(value: str) -> str:
        return re.sub(r"[^A-Za-z0-9.-]", "", value).rstrip(".")

    @staticmethod
    def _xml_text(content: bytes) -> str:
        try:
            root = ET.fromstring(content)
            return _clean(" ".join(root.itertext()))
        except ET.ParseError:
            return _clean(unescape(content.decode("utf-8", errors="replace")))

    def lookup(self, law_code: str, section_number: str) -> dict[str, Any]:
        try:
            archive = ZipFile(self.archive_path)
        except (OSError, BadZipFile) as exc:
            raise StatutoryResolutionError(f"Cannot open California PUBINFO archive: {exc}") from exc
        with archive:
            members = {PurePosixPath(i.filename.replace("\\", "/")).name.upper(): i
                       for i in archive.infolist()}
            data_member = members.get("LAW_SECTION_TBL.DAT")
            if data_member is None:
                raise StatutoryResolutionError("PUBINFO archive does not contain LAW_SECTION_TBL.dat.")
            candidates = []
            try:
                with archive.open(data_member) as raw:
                    wrapper = TextIOWrapper(raw, encoding="utf-8", errors="replace", newline="")
                    for row in csv.reader(wrapper, delimiter="\t", quotechar="`"):
                        if not row or len(row) < len(self.LAW_SECTION_COLUMNS):
                            continue
                        record = dict(zip(self.LAW_SECTION_COLUMNS, row))
                        if record["law_code"].strip().upper() != law_code.upper():
                            continue
                        if self._section_key(record["section_num"]) != self._section_key(section_number):
                            continue
                        lob = record["content_lob"].strip().replace("\\", "/")
                        content = None
                        if lob:
                            lob_member = members.get(PurePosixPath(lob).name.upper())
                            if lob_member:
                                content = self._xml_text(archive.read(lob_member))
                        record["content_text"] = content
                        candidates.append(record)
            except (UnicodeError, csv.Error) as exc:
                raise StatutoryResolutionError(f"Could not parse LAW_SECTION_TBL.dat: {exc}") from exc
        return {
            "law_code": law_code.upper(),
            "section_number": section_number,
            "archive_name": os.path.basename(self.archive_path),
            "candidate_versions": candidates,
            "candidate_count": len(candidates),
            "status": (
                "not_found_in_pubinfo_archive" if not candidates else
                "ambiguous_multiple_versions" if len(candidates) > 1 else
                "retrieved_from_pubinfo_archive"
            ),
            "limitations": [
                "PUBINFO is an official California Legislative Information data export, but its session and daily update files have distinct coverage.",
                "The importer preserves each matching row and its effective-date/history fields; it does not certify historical completeness or select a legally operative version.",
                "Confirm chaptered legislation, effective dates, and source history before relying on the text.",
            ],
        }


class StatutoryResolver:
    def __init__(self, *, transport: Callable[[str, float], Any] | None = None,
                 timeout: float = 20.0):
        self.timeout = timeout
        self.transport = transport or self._http_get

    @staticmethod
    def _http_get(url: str, timeout: float) -> bytes:
        req = Request(url, headers={"Accept": "application/xml, text/xml;q=0.9, */*;q=0.5",
                                    "User-Agent": "Legal-Intelligence-Library/0.1"})
        default_cafile = ssl.get_default_verify_paths().cafile
        if default_cafile and os.path.exists(default_cafile):
            context = ssl.create_default_context(cafile=default_cafile)
        elif os.path.exists("/etc/ssl/cert.pem"):
            context = ssl.create_default_context(cafile="/etc/ssl/cert.pem")
        else:
            context = ssl.create_default_context()
        with urlopen(req, timeout=timeout, context=context) as response:
            return response.read(), response.headers.get("Last-Modified")

    @staticmethod
    def _validate_official_url(url: str) -> None:
        parsed = urlparse(url)
        if parsed.scheme != "https" or parsed.hostname not in {
            "www.ecfr.gov", "www.govinfo.gov", "uscode.house.gov", "leginfo.legislature.ca.gov"
        }:
            raise StatutoryResolutionError("Refusing a non-HTTPS or non-official source URL.")

    def _fetch(self, url: str) -> bytes:
        self._validate_official_url(url)
        try:
            payload = self.transport(url, self.timeout)
        except Exception as exc:
            raise StatutoryResolutionError(f"Official source request failed: {exc}") from exc
        last_modified = None
        if isinstance(payload, tuple) and len(payload) == 2:
            payload, last_modified = payload
        if isinstance(payload, str):
            payload = payload.encode("utf-8")
        if not isinstance(payload, (bytes, bytearray)):
            raise StatutoryResolutionError("Unexpected source response type.")
        return bytes(payload), last_modified

    @staticmethod
    def _parse_ecfr_date(raw: str | None) -> str | None:
        if not raw:
            return None
        cleaned = _clean(raw).replace("Sept.", "Sep.")
        normalized = re.sub(
            r"^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.",
            r"\1", cleaned
        )
        for fmt in ("%b %d, %Y", "%B %d, %Y"):
            try:
                return datetime.strptime(normalized, fmt).date().isoformat()
            except ValueError:
                pass
        return None

    @staticmethod
    def _extract_ecfr_section(xml_bytes: bytes, section_number: str) -> dict[str, str] | None:
        try:
            root = ET.fromstring(xml_bytes)
        except ET.ParseError as exc:
            raise StatutoryResolutionError(f"GovInfo returned invalid XML: {exc}") from exc

        def find_in(container: ET.Element, raw_date: str | None):
            for section in container.iter():
                tag = section.tag.split("}")[-1].upper()
                if tag == "SECTION":
                    raw_number = section.get("N") or ""
                elif tag.startswith("DIV") and section.get("TYPE", "").upper() == "SECTION":
                    raw_number = section.get("N") or ""
                else:
                    continue
                actual = _clean(raw_number).replace("§", "").strip()
                if actual != section_number:
                    continue
                heading = next((e for e in section.iter()
                                if e.tag.split("}")[-1].upper() in {"HEAD", "SUBJECT"}), None)
                return {
                    "section_number": actual,
                    "heading": _clean("".join(heading.itertext())) if heading is not None else "",
                    "text": _clean(" ".join(section.itertext())),
                    "content_date_raw": raw_date,
                    "content_date": StatutoryResolver._parse_ecfr_date(raw_date),
                }
            return None

        wrappers = [e for e in root.iter() if e.tag.split("}")[-1].upper() == "ECFRBRWS"]
        for wrapper in wrappers:
            date_node = next((e for e in wrapper.iter()
                              if e.tag.split("}")[-1].upper() == "AMDDATE"), None)
            raw_date = _clean("".join(date_node.itertext())) if date_node is not None else None
            found = find_in(wrapper, raw_date)
            if found:
                return found
        return find_in(root, None)

    @staticmethod
    def _current_uscode_release(page_bytes: bytes) -> tuple[str, str | None]:
        page_text = unescape(re.sub(r"<[^>]+>", " ", page_bytes.decode("utf-8", errors="replace")))
        page_text = _clean(page_text)
        match = re.search(r"Current Release Point\s+Public Law\s+(\d+)-(\d+)", page_text, re.I)
        if not match:
            raise StatutoryResolutionError("Could not identify the current U.S. Code release point on the OLRC download page.")
        release = f"{match.group(1)}-{match.group(2)}"
        date_match = re.search(
            r"All files are current through Public Law\s+" + re.escape(release) + r"\s*\(([^)]+)\)",
            page_text, re.I,
        )
        release_date = None
        if date_match:
            for fmt in ("%B %d, %Y", "%b %d, %Y"):
                try:
                    release_date = datetime.strptime(date_match.group(1), fmt).date().isoformat()
                    break
                except ValueError:
                    pass
        return release, release_date

    @staticmethod
    def _extract_uscode_section(zip_bytes: bytes, section_number: str) -> dict[str, str] | None:
        try:
            archive = ZipFile(BytesIO(zip_bytes))
        except BadZipFile as exc:
            raise StatutoryResolutionError("OLRC returned an invalid U.S. Code ZIP archive.") from exc
        with archive:
            members = [i for i in archive.infolist() if i.filename.lower().endswith(".xml")]
            if not members:
                raise StatutoryResolutionError("U.S. Code ZIP archive contains no XML title file.")
            member = members[0]
            if member.file_size > 250 * 1024 * 1024:
                raise StatutoryResolutionError("U.S. Code XML exceeds the 250 MB safety limit.")
            try:
                with archive.open(member) as stream:
                    for _, element in ET.iterparse(stream, events=("end",)):
                        if element.tag.split("}")[-1].lower() != "section":
                            continue
                        nums = [e for e in element.iter()
                                if e.tag.split("}")[-1].lower() == "num"]
                        if not nums or (nums[0].get("value") or "").strip() != section_number:
                            element.clear()
                            continue
                        heading = next((e for e in element.iter()
                                        if e.tag.split("}")[-1].lower() == "heading"), None)
                        return {
                            "section_number": section_number,
                            "heading": _clean("".join(heading.itertext())) if heading is not None else "",
                            "text": _clean(" ".join(element.itertext())),
                        }
            except ET.ParseError as exc:
                raise StatutoryResolutionError(f"OLRC U.S. Code XML is invalid: {exc}") from exc
        return None

    def resolve(self, citation_text: str, *, as_of: str | None = None,
                include_text: bool = False,
                california_archive_path: str | None = None) -> dict[str, Any]:
        citation = parse_statutory_citation(citation_text)
        if as_of:
            try:
                date.fromisoformat(as_of)
            except ValueError as exc:
                raise ValueError("as_of must be an ISO date YYYY-MM-DD") from exc
        now = datetime.now(timezone.utc).isoformat()
        base = {
            "citation": asdict(citation),
            "requested_as_of": as_of,
            "retrieved_at": now,
            "human_review_required": True,
            "limitations": [],
        }
        if citation.jurisdiction == "US" and citation.source_type == "regulation":
            title = int(citation.title or "0")
            if not 1 <= title <= 50:
                raise ValueError("CFR title must be between 1 and 50")
            url = f"https://www.govinfo.gov/bulkdata/ECFR/title-{title}/ECFR-title{title}.xml"
            data, last_modified = self._fetch(url)
            section = self._extract_ecfr_section(data, citation.section)
            content_date_raw = section.get("content_date_raw") if section else None
            content_date = section.get("content_date") if section else None
            if section is None:
                return {
                    **base, "status": "not_found_in_returned_title_xml",
                    "source_url": url, "source_file_last_modified": last_modified,
                    "source_content_date_raw": content_date_raw,
                    "source_content_date": content_date, "text": None,
                    "limitations": ["No matching SECTION element was found in the returned GovInfo bulk XML.",
                                    "Verify citation format and title."],
                }
            if as_of and content_date and as_of > content_date:
                status = "retrieved_snapshot_stale_for_requested_date"
            elif as_of and content_date and as_of < content_date:
                status = "retrieved_snapshot_after_requested_date"
            elif as_of and content_date == as_of:
                status = "retrieved_snapshot_date_matches_request"
            else:
                status = "retrieved_latest_bulk_snapshot"
            return {
                **base, "status": status, "source_url": url,
                "source_name": "GovInfo Electronic Code of Federal Regulations bulk data",
                "reader_url": f"https://www.ecfr.gov/current/title-{title}/section-{citation.section}",
                "source_file_last_modified": last_modified,
                "source_content_date_raw": content_date_raw,
                "source_content_date": content_date,
                "section_text": section,
                "version_note": "The title's internal AMDDATE is the content currency marker; HTTP Last-Modified is only file metadata.",
                "limitations": [
                    "GovInfo bulk snapshots update on a title-by-title schedule and may lag the live eCFR.",
                    "This bulk snapshot is not a point-in-time history service. A mismatch between requested_as_of and the title AMDDATE means the requested date is not verified.",
                    "eCFR is an editorial compilation, not the official annual CFR edition.",
                    "Check Federal Register amendments, corrections, delayed effective dates, and agency-specific context.",
                ],
            }
        if citation.jurisdiction == "US" and citation.source_type == "statute":
            title = int(citation.title or "0")
            if not 1 <= title <= 54:
                raise ValueError("U.S. Code title must be between 1 and 54")
            reader_url = (f"https://uscode.house.gov/view.xhtml?"
                          f"{urlencode({'req': f'granuleid:USC-prelim-title{title}-section{citation.section}', 'num': '0', 'edition': 'prelim'})}")
            if not include_text:
                return {
                    **base, "status": "official_locator_only",
                    "source_url": reader_url, "source_name": "Office of the Law Revision Counsel, U.S. House of Representatives",
                    "limitations": [
                        "This provider returns an official locator, not retrieved statutory text.",
                        "The prelim edition is not a historical point-in-time edition.",
                        "For historical research, select the exact official release point and confirm amendments and effective dates.",
                    ],
                }
            page_url = "https://uscode.house.gov/download.html"
            page, _ = self._fetch(page_url)
            release, release_date = self._current_uscode_release(page)
            congress, law_number = release.split("-", 1)
            zip_url = (f"https://uscode.house.gov/download/releasepoints/us/pl/{congress}/{law_number}/"
                       f"xml_usc{title}@{release}.zip")
            archive_bytes, last_modified = self._fetch(zip_url)
            section = self._extract_uscode_section(archive_bytes, citation.section)
            if section is None:
                return {
                    **base, "status": "not_found_in_current_release",
                    "source_url": zip_url, "reader_url": reader_url,
                    "source_release_point": release, "source_current_through": release_date,
                    "limitations": ["The requested section was not found in the current OLRC title XML.",
                                    "Verify the citation, title, and positive-law classification."],
                }
            if as_of and release_date and as_of > release_date:
                status = "retrieved_release_stale_for_requested_date"
            elif as_of and release_date and as_of < release_date:
                status = "retrieved_release_after_requested_date"
            else:
                status = "retrieved_current_release_point"
            return {
                **base, "status": status, "source_url": zip_url,
                "reader_url": reader_url,
                "source_name": "Office of the Law Revision Counsel, U.S. House of Representatives",
                "source_release_point": release, "source_current_through": release_date,
                "source_file_last_modified": last_modified,
                "section_text": section,
                "limitations": [
                    "The current release point is not a general point-in-time history service.",
                    "If requested_as_of differs from source_current_through, the exact historical text is not verified.",
                    "For non-positive-law titles, the United States Code is prima facie evidence; the underlying Statutes at Large control in case of discrepancy.",
                    "Confirm amendment effective dates, source notes, and applicable public laws.",
                ],
            }
        if citation.jurisdiction == "CA":
            code_abbr = next(k for k, v in CA_CODES.items() if v == citation.code_name)
            url = ("https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?"
                   + urlencode({"sectionNum": citation.section, "lawCode": code_abbr}))
            if california_archive_path:
                result = CaliforniaPubinfoReader(california_archive_path).lookup(code_abbr, citation.section)
                status = result["status"]
                if as_of and result["candidate_count"]:
                    status = "historical_version_candidates_not_verified"
                return {
                    **base, "status": status,
                    "source_url": "https://downloads.leginfo.legislature.ca.gov/",
                    "reader_url": url,
                    "source_name": "California Legislative Information PUBINFO export",
                    "pubinfo_result": result,
                    "limitations": result["limitations"] + (
                        ["A requested as_of date was supplied; this importer does not select or certify a historically operative version."]
                        if as_of else []
                    ),
                }
            if as_of:
                return {
                    **base, "status": "historical_version_not_resolved",
                    "source_url": "https://leginfo.legislature.ca.gov/faces/codes.xhtml",
                    "source_name": "California Legislative Information",
                    "limitations": [
                        "No California PUBINFO archive was supplied, so no code text was retrieved.",
                        "Use the official code version selector and session chapter history to verify the text effective on the requested date.",
                    ],
                }
            return {
                **base, "status": "official_locator_only",
                "source_url": url, "source_name": "California Legislative Information",
                "limitations": [
                    "This provider returns an official locator, not retrieved statutory text, unless a local PUBINFO archive is supplied.",
                    "The current displayed code may include amendments with different effective dates.",
                    "Confirm chaptered legislation, operative date, and any delayed or retroactive provisions.",
                ],
            }
        raise StatutoryResolutionError("No provider is configured for this citation.")
