#!/usr/bin/env python3
"""Isolated headless Chromium runtime for MycoMind's Playwright MCP bridge."""
from __future__ import annotations

import base64
import ipaddress
import json
import os
import socket
import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

MAX_TEXT = 14000
TARGET_ATTR = "data-mycomind-target"


def _preview_bridge_url(value: str, project_id: str) -> bool:
    try:
        parsed = urlparse(value)
        return (
            bool(project_id)
            and parsed.scheme == "http"
            and parsed.hostname == "host.docker.internal"
            and parsed.port == 4322
            and parsed.path.startswith(f"/p/{project_id}/")
            and not parsed.username
            and not parsed.password
        )
    except ValueError:
        return False


def _public_http_url(value: str) -> bool:
    try:
        parsed = urlparse(value)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            return False
        if parsed.username or parsed.password:
            return False
        addresses = {item[4][0] for item in socket.getaddrinfo(parsed.hostname, None)}
        return bool(addresses) and all(
            not (ipaddress.ip_address(address).is_private
                 or ipaddress.ip_address(address).is_loopback
                 or ipaddress.ip_address(address).is_link_local
                 or ipaddress.ip_address(address).is_reserved
                 or ipaddress.ip_address(address).is_multicast
                 or ipaddress.ip_address(address).is_unspecified)
            for address in addresses
        )
    except (ValueError, OSError):
        return False


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage"])
        preview_token = os.environ.get("MYCOMIND_PREVIEW_TOKEN", "")
        project_id = os.environ.get("MYCOMIND_PROJECT_ID", "")
        context = browser.new_context(
            accept_downloads=False,
            ignore_https_errors=False,
            service_workers="block",
            viewport={"width": 1440, "height": 1000},
        )
        page = context.new_page()

        def guard(route):
            if _preview_bridge_url(route.request.url, project_id) and preview_token:
                headers = dict(route.request.headers)
                headers["authorization"] = "Bearer " + preview_token
                headers["x-mycomind-project"] = project_id
                route.continue_(headers=headers)
            elif _public_http_url(route.request.url):
                route.continue_()
            else:
                route.abort("blockedbyclient")

        context.route("**/*", guard)

        def inspect(selector: str) -> dict:
            locator = page.locator(selector)
            count = locator.count()
            if count != 1:
                raise ValueError(f"Selector must match exactly one element; matched {count}.")
            return locator.evaluate("""el => ({
              tag: el.tagName.toLowerCase(),
              text: (el.innerText || el.textContent || '').trim().slice(0,240),
              ariaLabel: el.getAttribute('aria-label') || '',
              role: el.getAttribute('role') || '',
              type: el.getAttribute('type') || '',
              href: el.getAttribute('href') || '',
              name: el.getAttribute('name') || '',
              placeholder: el.getAttribute('placeholder') || '',
              disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
              download: el.hasAttribute('download'),
              formAction: el.form ? (el.form.getAttribute('action') || location.href) : '',
              formMethod: el.form ? (el.form.getAttribute('method') || 'get').toLowerCase() : '',
              inForm: !!el.form,
              pageUrl: location.href,
              pageTitle: document.title
            })""")

        for line in sys.stdin:
            try:
                command = json.loads(line)
                action = command.get("action")
                args = command.get("args") or {}
                result = None
                if action == "navigate":
                    url = str(args.get("url") or "")
                    if not (_public_http_url(url) or (_preview_bridge_url(url, project_id) and preview_token)):
                        raise ValueError("Only public HTTP(S) websites and the authenticated current-project preview bridge are allowed.")
                    response = page.goto(url, wait_until="domcontentloaded", timeout=30000)
                    result = {"url": page.url, "title": page.title(), "status": response.status if response else None}
                elif action == "snapshot":
                    items = page.locator("a,button,input,textarea,select,[role=button],[role=link]").evaluate_all(
                        """els => els.map((el,i) => {
                          el.setAttribute('data-mycomind-target', String(i+1));
                          const form = el.form;
                          return {
                            selector: '[data-mycomind-target="' + (i+1) + '"]',
                            tag: el.tagName.toLowerCase(),
                            text: (el.innerText || el.textContent || '').trim().slice(0,160),
                            ariaLabel: el.getAttribute('aria-label') || '',
                            role: el.getAttribute('role') || '',
                            type: el.getAttribute('type') || '',
                            href: el.getAttribute('href') || '',
                            name: el.getAttribute('name') || '',
                            placeholder: el.getAttribute('placeholder') || '',
                            disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true',
                            inForm: !!form
                          };
                        }).slice(0,100)"""
                    )
                    try:
                        text = page.locator("body").inner_text(timeout=5000)[:MAX_TEXT]
                    except Exception:
                        text = ""
                    result = {"url": page.url, "title": page.title(), "text": text, "elements": items}
                elif action == "inspect":
                    result = inspect(str(args["selector"]))
                elif action == "click":
                    selector = str(args["selector"])
                    meta = inspect(selector)
                    if meta["disabled"]:
                        raise ValueError("The selected element is disabled.")
                    href = str(meta.get("href") or "").strip().lower()
                    if meta.get("download") or href.startswith(("javascript:", "data:", "file:", "mailto:", "tel:")):
                        raise ValueError("Script, file, download and external-app links are blocked.")
                    page.locator(selector).click(timeout=12000)
                    if len(context.pages) > 1:
                        page = context.pages[-1]
                    result = {"url": page.url, "title": page.title(), "clicked": meta}
                elif action == "fill":
                    selector = str(args["selector"])
                    meta = inspect(selector)
                    if meta["tag"] not in {"input", "textarea"}:
                        raise ValueError("Fill is limited to input and textarea elements.")
                    if meta["type"] in {"password", "file", "hidden"}:
                        raise ValueError("Password, file and hidden inputs cannot be filled by this agent.")
                    page.locator(selector).fill(str(args.get("value", "")), timeout=10000)
                    result = {"filled": selector, "characters": len(str(args.get("value", ""))), "url": page.url}
                elif action == "select":
                    selector = str(args["selector"])
                    meta = inspect(selector)
                    if meta["tag"] != "select":
                        raise ValueError("Select requires a select element.")
                    page.locator(selector).select_option(value=str(args["value"]), timeout=10000)
                    result = {"selected": selector, "url": page.url}
                elif action == "press":
                    selector = str(args["selector"])
                    inspect(selector)
                    page.locator(selector).press(str(args["key"]), timeout=10000)
                    result = {"pressed": str(args["key"]), "url": page.url, "title": page.title()}
                elif action == "back":
                    page.go_back(wait_until="domcontentloaded", timeout=15000)
                    result = {"url": page.url, "title": page.title()}
                elif action == "wait":
                    selector = args.get("selector")
                    if selector:
                        page.locator(str(selector)).wait_for(timeout=min(int(args.get("timeout_ms", 10000)), 15000))
                    else:
                        page.wait_for_timeout(min(int(args.get("timeout_ms", 1000)), 10000))
                    result = {"url": page.url, "title": page.title()}
                elif action == "screenshot":
                    image = page.screenshot(full_page=bool(args.get("full_page", False)), animations="disabled")
                    result = {"mimeType": "image/png", "data": base64.b64encode(image).decode("ascii")}
                elif action == "tabs":
                    result = [{"url": p.url, "title": p.title()} for p in context.pages]
                elif action == "close":
                    context.close()
                    browser.close()
                    result = {"closed": True}
                    print(json.dumps({"id": command.get("id"), "result": result}), flush=True)
                    return
                else:
                    raise ValueError("Unknown browser runtime action.")
                print(json.dumps({"id": command.get("id"), "result": result}, ensure_ascii=False), flush=True)
            except Exception as exc:
                print(json.dumps({"id": command.get("id"), "error": str(exc)[:500]}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
