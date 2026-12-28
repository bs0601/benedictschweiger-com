# Website · Redaktion und Veröffentlichung

## Autorenschaft ab 28. Dezember 2026

Benedict schreibt sämtliche redaktionellen Sätze der Website selbst. Seine gelieferten Texte und freigegebenen Zitate wörtlich übernehmen. Bei fehlendem Original nur bestätigte Fakten, Stichpunkte und knappe Bedienelemente verwenden. Keine KI-Essays, Geschichten, Beispiele oder Verkaufsversprechen ergänzen. Beide Prüfungen dürfen auf Probleme hinweisen. Änderungen am Wortlaut kommen von Benedict.

Aktuell ist nur die Workshop-Warteliste mit Impressum und Datenschutz öffentlich vorgesehen. Das frühere redaktionelle Material bleibt außerhalb der veröffentlichten Ausgabe. Die separate Infrastruktur und Casa Maresias bleiben eigenständig.

## Redaktionelle Prüfung

Für jeden neuen oder geänderten redaktionellen Text auf benedictschweiger.com gelten zwei Durchgänge. Das gilt auch für die Startseite, Junto 27, Blogbeiträge, Einführungen, Übungen und die Antworten im Selbsttest.

1. **Gedankengang vor dem Schreiben.** Lies den installierten Skill `benedict-essay` und seine Referenz `references/fuehrung.md`. Bestimme die zentrale Aussage und den Nutzen für jemanden ohne Vorwissen. Entwickle den Gedanken von Absatz zu Absatz. Prüfe die Übergänge ohne Überschriften und lies den Schluss direkt nach dem Einstieg. Bei einer kurzen Erklärung, einer Auswahl oder einem Angebot zählt, ob der Leser den Zusammenhang und den nächsten Schritt versteht. Gib solchen Texten keine künstliche Essayform.
2. **Sprache am fertigen Text.** Wende den installierten Humanizer vollständig an. Maßgeblich sind Benedicts jüngste Aussagen und die gesicherten Quellen. Prüfe nach jeder Änderung noch einmal die Übergänge, den Rhythmus und den Abgleich mit dem Material. Behauptungen, Zahlen, Unsicherheit, Namen, Zitate, Beispiele und Links erhalten. Keine Erlebnisse erfinden.

## Automatische Prüfung

- In einem neuen Checkout mit `bash scripts/install-humanizer.sh` die gemeinsame lokale Prüfung installieren. Beide Skills einschließlich der Referenz werden in den geprüften Versionen unter `~/.codex/skills/` benötigt.
- Neue Texte in den redaktionellen Hauptbereich der Seite aufnehmen. Bei interaktiven Seiten die Texte bevorzugt als HTML ausgeben. Für fest eingebaute Meldungen im eigenen Inline-Skript das Attribut `data-editorial` verwenden und die Erfassung mit einem Test absichern. Keine Nutzereingaben oder Zugangsdaten aufnehmen. Texte aus extern nachgeladenen Quellen brauchen eine eigene Einbindung.
- Vor dem Livegang `python3 scripts/humanizer.py review` ausführen. Der lokale Commit startet dieselbe Prüfung automatisch. Erst prüft der Essay-Skill, dann der Humanizer. Beide müssen dieselbe Fassung akzeptieren. Hinweise im Quelltext beheben und erneut prüfen. Das Programm schreibt keine Texte um.
- Der Build prüft die gerenderten Texte mit `python3 scripts/humanizer.py verify`. Fehlt einer der Nachweise, stoppt der Build. Die 53 bisherigen redaktionellen Seiten aus Stand 4dcfcdc sind für die Essay-Prüfung als unveränderter Bestand erfasst. Änderungen durchlaufen beide Prüfungen. Einträge in `editorial/humanizer.json` nur durch die Prüfung erzeugen lassen. Keine Ausnahmen für neue Beiträge anlegen.
- Bei Änderungen der Prüflogik `python3 scripts/test_humanizer.py` ausführen. Bei neuen Skill-Versionen erst den Inhalt und die Referenz prüfen, dann die Versionsbindung bewusst aktualisieren.
- Redaktionelle Prüfungen erteilen keine Veröffentlichungsfreigabe. Vor dem Push muss Benedict die Veröffentlichung ausdrücklich autorisiert haben. Keine privaten Unterlagen, Zugangsdaten oder Ausgaben des Sprachmodells veröffentlichen.
