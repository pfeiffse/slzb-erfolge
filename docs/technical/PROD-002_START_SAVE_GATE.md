# B-02: Freigabe für atomare Startspeicherung

Im Repository ist kein vorhandener atomarer Serverpfad für das gemeinsame
Speichern von `competition_entries` und `competition_entry_participants`
ersichtlich. Daher sperrt das manuelle Startformular vorläufig Neuanlagen sowie
Änderungen an Startart und Personenzuordnung. Andere Änderungen an bestehenden
Starts erfolgen dort als einzelnes Update; Status, Importmetadaten und Zuordnungen
werden dabei nicht geschrieben. Das Update vergleicht den beim Öffnen geladenen
`updated_at`-Wert und verweigert ohne gültigen Wert das Speichern. Dieser
Konfliktschutz wirkt nur, wenn **alle** beteiligten Schreibpfade `updated_at`
bei jeder Änderung zuverlässig erneuern; er ist keine allgemeine
Nebenläufigkeits- oder Integritätsgarantie. Dafür ist ein serverseitig
erzwungener Versionsmechanismus erforderlich. Bei Netzwerkfehlern ist der
Erfolg eines Updates ungewiss; vor erneutem Speichern den Stand neu laden und
prüfen.

Der bestehende Startimport ist weiterhin über die Oberfläche erreichbar und
wird durch diese Formularsperre nicht geschützt: Er erstellt Start und
Zuordnung in getrennten Aufrufen und versucht bei Fehlern eine clientseitige
Rücknahme. Diese ist keine Transaktion. Der Import ist nicht Teil dieser
Änderung und darf nicht als durch die Formularsperre abgesichert gelten.

Für die vollständige Behebung muss ein Mensch eine Schema-/Sicherheitsänderung
freigeben: eine transaktionale Datenbankfunktion, die Start und vollständige
Zuordnungsliste in **einer** Transaktion anlegt oder aktualisiert und bei jedem
Fehler vollständig zurückrollt. Sie muss bestehende nicht bearbeitete Felder
einschließlich Status und Importmetadaten erhalten, konkurrierende Änderungen
geeignet absichern und bestehende Autorisierung/RLS sowie begrenzte
Ausführungsrechte beachten. Nach Review und genehmigter Migration zunächst nur
in isoliertem, ausdrücklich freigegebenem Staging mit synthetischen Daten
Insert-, Update-, Netzwerk- und Rollbackfehler prüfen; danach den Client auf
diesen Pfad umstellen und die temporäre Sperre entfernen. Keine Migration oder
Produktionsaktion wurde durchgeführt.
