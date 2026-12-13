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
            with tarfile.open(bundle) as result:
                self.assertEqual(result.getnames(), [
                    "model", "model/graph", "model/graph/phones", "model/graph/phones/example"
                ])
                self.assertTrue(all(entry.isdir() for entry in result.getmembers()[:-1]))
                self.assertEqual(result.extractfile("model/graph/phones/example").read(), b"speech")
