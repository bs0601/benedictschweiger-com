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
        self.report = dict(version=h.VERSION, skill=h.PIN, reviewed={}, legacy={},
                           essay=dict(skill=h.ESSAY_PIN, reference=h.EXAMPLE_PIN, reviewed={}, legacy={}))
        # Tests also run on machines without local writing skills or a Codex login.
        for key,pin in [('SKILL','PIN'),('ESSAY','ESSAY_PIN'),('EXAMPLE','EXAMPLE_PIN')]:
            path = self.root/key
            path.write_text('fixture-'+key)
            override = patch.multiple(h, **{key:path,pin:h.digest(path.read_text())})
            override.start()
            self.addCleanup(override.stop)
        self.report.update(skill=h.PIN)
        self.report['essay'].update(skill=h.ESSAY_PIN, reference=h.EXAMPLE_PIN)

    def test_measurement_dialog(self):
        (self.root/'js').mkdir()
        source = self.root/'js/messung.js'
        source.write_text('const copy = {"de":{"yes":"Erlauben"},"en":{"yes":"Allow"}};')
        pages = h.collect(self.root)
        self.assertEqual(pages['js/messung.js/de#interaktiv'], 'Erlauben')
        self.assertEqual(pages['js/messung.js/en#interaktiv'], 'Allow')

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
        with self.assertRaises(ValueError):h.check(self.pages,self.report)
        self.report['essay']['legacy'].update(self.report['legacy'])
        self.assertFalse(h.check(self.pages,self.report))
        (self.root/'neue-seite.html').write_text('<main>Ein neuer Beitrag</main>')
        with self.assertRaises(ValueError):h.check(h.collect(self.root),self.report)

    def test_unavailable_review(self):
        with patch.object(h,'SKILL',self.root/'missing'):
            with self.assertRaises(ValueError):h.check(self.pages,self.report,h.review)
        self.assertFalse(self.report['reviewed'])

    def test_cli_contract(self):
        prompts=[]
        def fake(cmd,**kw):
            self.assertIn('read-only',cmd)
            prompts.append(kw['input'])
            self.assertIn('Ein Beispiel',kw['input'])
            Path(cmd[cmd.index('--output-last-message')+1]).write_text(json.dumps({'decision':'pass','reasons':[]}))
            return h.subprocess.CompletedProcess(cmd,0)
        with patch.object(h.subprocess,'run',side_effect=fake),patch.object(h.shutil,'which',return_value='codex'):
            self.assertTrue(h.check(self.pages,self.report,h.review))
            self.assertFalse(h.check(self.pages,self.report,h.review))
        self.assertEqual(len(prompts),2)
        self.assertIn(h.ESSAY.read_text(),prompts[0])
        self.assertIn(h.EXAMPLE.read_text(),prompts[0])
        self.assertIn(h.SKILL.read_text(),prompts[1])
        self.assertEqual(self.report['reviewed'], self.report['essay']['reviewed'])

    def test_both_stages_required(self):
        yes = dict(decision='pass',reasons=[])
        no = dict(decision='revise',reasons=['Absatz ohne Übergang'])
        for answers in ([no],[yes,no],[yes,dict(decision='pass',reasons=['Offen'])]):
            with patch.object(h,'evaluate',side_effect=answers) as run:
                with self.assertRaises(ValueError):h.check(self.pages,self.report,h.review)
                self.assertEqual(run.call_count,len(answers))
                self.assertFalse(self.report['reviewed'])
                self.assertFalse(self.report['essay']['reviewed'])

    def test_changed_reference_stops_review(self):
        h.EXAMPLE.write_text('Andere Referenz')
        with patch.object(h,'evaluate') as run:
            with self.assertRaises(ValueError):h.review('index.html','Text')
            run.assert_not_called()

    def test_build_needs_both_exact_versions(self):
        h.check(self.pages,self.report,lambda *_:dict(decision='pass',reasons=[]))
        with patch.object(h,'evaluate') as run:
            for section in (self.report,self.report['essay']):
                section['reviewed']['index.html']='outdated'
                with self.assertRaises(ValueError):h.check(self.pages,self.report)
                section['reviewed']['index.html']=h.digest(self.pages['index.html'])
            self.report['essay']['reference']='outdated'
            with self.assertRaises(ValueError):h.check(self.pages,self.report)
            del self.report['essay']
            with self.assertRaises(ValueError):h.check(self.pages,self.report)
            run.assert_not_called()

    def test_all_articles_and_interactive_answers(self):
        self.file.write_text('<article>Erster Text</article><article>Zweiter Text</article>'
                             '<script data-editorial>let x="Der Kunde wartet."</script>')
        text=h.collect(self.root)['index.html#interaktiv']
        self.assertIn('Zweiter Text',h.collect(self.root)['index.html'])
        self.assertIn('Der Kunde wartet.',text)
        self.file.write_text(self.file.read_text().replace('wartet','fragt'))
        self.assertNotEqual(text,h.collect(self.root)['index.html#interaktiv'])

    def test_review_stops_on_unavailable_codex(self):
        with patch.object(h.shutil,'which',return_value=None):
            with self.assertRaises(ValueError):h.check(self.pages,self.report,h.review)
        self.assertFalse(self.report['essay']['reviewed'])

    def test_prose_only(self):
        self.file.write_text('<head><title>Lesen</title></head><main class="x">Ein Beispiel<script>1</script></main>')
        self.assertEqual(self.pages,h.collect(self.root))
        self.file.write_text('<head><title>Lesen</title></head><main>Ein Beispiel<input data-beispiel="Zusatz"></main>')
        self.assertNotEqual(self.pages,h.collect(self.root))

if __name__=='__main__':unittest.main()
