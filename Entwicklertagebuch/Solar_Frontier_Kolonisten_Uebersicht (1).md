# Solar Frontier: Origins -- Kolonisten

## 1. Wann kommen die ersten Kolonisten?

-   Zu Spielbeginn startet das Unternehmen mit **0 Kolonisten**.
-   Die ersten Kolonisten kommen nach Abschluss eines entsprechenden
    **Auftrags**.
-   Im Aufgabenbereich **„Die Kolonisten"** sind weitere **50
    Kolonisten** als Belohnung vorgesehen.

## 2. Wie vermehren sich Kolonisten?

-   Das geplante Wachstum ist an das Bevölkerungswachstum auf der Erde
    gekoppelt.
-   Als Wachstumsrichtwert wurde festgelegt: **1 zusätzlicher Kolonist
    alle 30 Sekunden bei 100 % Wachstum**.
-   Dieser Wert beschreibt den zuletzt besprochenen Zielwert. Ob er in
    der aktuellen Spielversion bereits vollständig aktiv ist, muss im
    Spielcode geprüft werden.
-   Kolonisten können außerdem mit Raketen zu anderen Planeten
    transportiert werden.

## 3. Was benötigen Kolonisten?

Jeder Kolonist benötigt:

  Bedarf      Verbrauch pro Kolonist
  --------- ------------------------
  Nahrung                  0,00001 t
  Wasser                   0,00001 t

Die Versorgung muss auf dem jeweiligen Planeten ausreichend vorhanden
sein. Bei Rohstoffmangel kann die Versorgung beziehungsweise die daran
gekoppelte Entwicklung beeinträchtigt werden; konkrete zusätzliche
Folgen sind hier nicht festgelegt.

## 4. Transport mit Raketen

-   Kolonisten können per Rakete transportiert werden.
-   Die zuletzt festgelegte Kapazität beträgt **maximal 25 Kolonisten
    pro Rakete**.
-   Die Anzahl soll über einen Schieberegler einstellbar sein.

## 5. Einnahmen

-   Jeder Kolonist im Sonnensystem erzeugt **0,1 GünniDollar pro
    Sekunde**.

## 6. Geplante Funktion: Kolonisten verleihen

Als zukünftige Mehrspieler-Funktion wurde vorgeschlagen, Kolonisten
zeitweise an andere Spieler zu verleihen, beispielsweise 400 Kolonisten
für 5 Ingame-Tage. Nach Ablauf sollen sie automatisch zum ursprünglichen
Besitzer zurückkehren. Die Umsetzung und die Behandlung
unterschiedlicher Online-Spielzeiten sind noch offen.

------------------------------------------------------------------------

## Kurzüberblick

-   **Startbestand:** 0 Kolonisten
-   **Erste Kolonisten:** nach Abschluss eines Auftrags
-   **Weitere Belohnung:** 50 Kolonisten über „Die Kolonisten"
-   **Wachstumsrichtwert:** 1 Kolonist je 30 Sekunden bei 100 % Wachstum
-   **Nahrung:** 0,00001 t je Kolonist
-   **Wasser:** 0,00001 t je Kolonist
-   **Raketen-Transport:** bis zu 25 Kolonisten, per Schieberegler
    einstellbar
-   **Einnahmen:** 0,1 GünniDollar je Kolonist und Sekunde

*Hinweis: Diese Übersicht fasst die bisher festgelegten beziehungsweise
besprochenen Regeln zusammen. Nicht ausdrücklich bestätigte oder noch
nicht geprüfte Implementierungsdetails sind als geplant bzw. zu prüfen
gekennzeichnet.*
