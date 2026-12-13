import tarfile
import tempfile
import unittest
import zipfile
from pathlib import Path

from scripts.models import repackage


class ModelArchiveTest(unittest.TestCase):
    def test_vosk_extractor_requires_directories_before_files(self):
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / "model.zip"
            bundle = Path(temp) / "model.tar.gz"
            with zipfile.ZipFile(archive, "w") as source:
                source.writestr("source/graph/phones/example", b"speech")
            repackage(archive, bundle, "source")
            second = Path(temp) / "second.tar.gz"
            repackage(archive, second, "source")
            self.assertEqual(bundle.read_bytes(), second.read_bytes())
            with tarfile.open(bundle) as result:
                self.assertEqual(result.getnames(), [
                    "model", "model/graph", "model/graph/phones", "model/graph/phones/example"
                ])
                self.assertTrue(all(entry.isdir() for entry in result.getmembers()[:-1]))
                self.assertEqual(result.extractfile("model/graph/phones/example").read(), b"speech")
