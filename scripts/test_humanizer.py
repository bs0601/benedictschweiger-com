from pathlib import Path
import json
import tempfile
import unittest
from unittest.mock import patch
import humanizer as h

class Checks(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.file = self.root/'index.html'
        self.file.write_text('<head><title>Lesen</title></head><main>Ein Beispiel</main>')
        self.pages = h.collect(self.root)
        self.report = dict(version=h.VERSION, skill=h.PIN, reviewed={}, legacy={})

    def test_add_and_change(self):
        with self.assertRaises(ValueError):h.check(self.pages,self.report)
        with self.assertRaises(ValueError):h.check(self.pages,self.report,lambda *_: {'decision':'revise','reasons':['zu allgemein']})
        self.assertEqual({},self.report['reviewed'])
        self.assertTrue(h.check(self.pages,self.report,lambda *_:{'decision':'pass','reasons':[]}))
        self.assertFalse(h.check(self.pages,self.report))
        self.file.write_text('<head><title>Lesen</title></head><main>Ein anderes Beispiel</main>')
        with self.assertRaises(ValueError):h.check(h.collect(self.root),self.report)

    def test_unchanged_legacy_and_new_post(self):
        self.report['legacy']['index.html']=h.digest(self.pages['index.html'])
        self.assertFalse(h.check(self.pages,self.report))
        (self.root/'neue-seite.html').write_text('<main>Ein neuer Beitrag</main>')
        with self.assertRaises(ValueError):h.check(h.collect(self.root),self.report)

    def test_unavailable_review(self):
        with patch.object(h,'SKILL',self.root/'missing'):
            with self.assertRaises(ValueError):h.check(self.pages,self.report,h.review)
        self.assertFalse(self.report['reviewed'])

    def test_cli_contract(self):
        def fake(cmd,**kw):
            self.assertIn('read-only',cmd)
            self.assertIn(h.SKILL.read_text(),kw['input'])
            self.assertIn('Ein Beispiel',kw['input'])
            Path(cmd[cmd.index('--output-last-message')+1]).write_text(json.dumps({'decision':'revise','reasons':['Text überarbeiten']}))
            return h.subprocess.CompletedProcess(cmd,0)
        with patch.object(h.subprocess,'run',side_effect=fake),patch.object(h.shutil,'which',return_value='codex'):
            with self.assertRaises(ValueError):h.check(self.pages,self.report,h.review)
            self.assertEqual({},self.report['reviewed'])

    def test_prose_only(self):
        self.file.write_text('<head><title>Lesen</title></head><main class="x">Ein Beispiel<script>1</script></main>')
        self.assertEqual(self.pages,h.collect(self.root))
        self.file.write_text('<head><title>Lesen</title></head><main>Ein Beispiel<input data-beispiel="Zusatz"></main>')
        self.assertNotEqual(self.pages,h.collect(self.root))

if __name__=='__main__':unittest.main()
