import sys
import unittest
from pathlib import Path
from types import ModuleType

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from browser_agent_adapter import validate_local_model_endpoint, create_local_browser_agent


class AdapterTests(unittest.TestCase):
    def test_accepts_loopback_endpoint(self):
        self.assertEqual(validate_local_model_endpoint("http://localhost:11434/v1/"), "http://localhost:11434/v1")

    def test_rejects_remote_endpoint(self):
        with self.assertRaises(ValueError):
            validate_local_model_endpoint("https://api.example.com/v1")

    def test_rejects_embedded_credentials(self):
        with self.assertRaises(ValueError):
            validate_local_model_endpoint("http://user:pass@localhost:11434/v1")

    def test_factory_uses_local_browser_and_domain_allowlist(self):
        browser_use = ModuleType("browser_use")
        browser_use.__path__ = []
        browser_llm = ModuleType("browser_use.llm")
        class FakeBrowser:
            def __init__(self, *args, **kwargs):
                self.args, self.kwargs = args, kwargs
        class FakeAgent:
            def __init__(self, *args, **kwargs):
                self.args, self.kwargs = args, kwargs
        class FakeChatOpenAI:
            def __init__(self, **kwargs):
                self.kwargs = kwargs
        browser_use.Browser = FakeBrowser
        browser_use.Agent = FakeAgent
        browser_llm.ChatOpenAI = FakeChatOpenAI
        old = {key: sys.modules.get(key) for key in ("browser_use", "browser_use.llm")}
        sys.modules["browser_use"] = browser_use
        sys.modules["browser_use.llm"] = browser_llm
        try:
            agent = create_local_browser_agent(
                "Find the title", model="qwen3:8b",
                allowed_domains=["example.org"]
            )
            self.assertEqual(agent.kwargs["browser"].args, ("chromium",))
            self.assertEqual(agent.kwargs["browser"].kwargs["allowed_domains"], ["example.org"])
            self.assertEqual(agent.kwargs["llm"].kwargs["base_url"], "http://127.0.0.1:11434/v1")
            self.assertFalse(agent.kwargs["web_search"])
            self.assertFalse(agent.kwargs["judge"])
        finally:
            for key, value in old.items():
                if value is None:
                    sys.modules.pop(key, None)
                else:
                    sys.modules[key] = value


if __name__ == "__main__":
    unittest.main()
