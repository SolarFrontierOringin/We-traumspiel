Solar Frontier: Origins – Dynamisches Entfernungssystem

Status: Konzept / noch nicht implementiert

1. Grundprinzip

Die aktuellen Positionen der Planeten werden zur Berechnung der Entfernungen verwendet.

Da sich alle Planeten auf ihren Umlaufbahnen bewegen, gibt es keine dauerhaft festen X-/Y-Koordinaten.

Maßstab:

- 1 px = 1 Million km
- Mittelpunkt der Sonne = Koordinate (0 / 0)
- Die vorhandenen Umlaufbahnen und Planetenbewegungen dienen als Berechnungsgrundlage.

2. Berechnung der Planetenpositionen

Die Position eines Planeten wird aus seinen bestehenden Bahndaten ermittelt:

- Bahnradius
- Aktueller Umlaufwinkel
- Umlaufgeschwindigkeit
- Startposition

Mathematische Grundlage:

"X = r * cos(α)"

"Y = r * sin(α)"

Dabei gilt:

- r = Bahnradius in Pixeln
- α = aktueller Umlaufwinkel

Es soll das bereits vorhandene Umlaufsystem verwendet werden. Keine zweite Berechnung der Planetenbewegungen erstellen.

3. Entfernung zwischen zwei Planeten

Die Entfernung wird anhand der jeweils aktuellen Koordinaten berechnet.

Formel:

"d = √((X2-X1)² + (Y2-Y1)²)"

Das Ergebnis wird anhand des Maßstabs umgerechnet:

1 px = 1 Million km

Dadurch wird die tatsächliche Entfernung zwischen zwei Planeten kontinuierlich neu ermittelt.

4. Zentrale JavaScript-Datei

Neue Datei: "game-distance.js"

Aufgaben:

- Aktuelle Planetenkoordinaten abrufen.
- Entfernung zwischen beliebigen Planeten berechnen.
- Maßstab zentral verwalten.
- Flugzeiten anhand der Transportgeschwindigkeit berechnen.
- Zoom und Bildschirmgröße bei der Berechnung ignorieren.

5. Verwendung

Das Entfernungssystem soll gemeinsam verwendet werden von:

- Raketen
- Transportdrohnen
- Frachtschiffen
- Raumstationen
- Weiteren zukünftigen Transportsystemen

6. Dynamische Flugzeiten

Die Flugzeit wird anhand der aktuellen Entfernung und der Geschwindigkeit des Transportmittels berechnet.

Dadurch können sich Flugzeiten abhängig von der Planetenkonstellation verändern.

7. Spätere Erweiterungen

- Dynamische Flugrouten.
- Berücksichtigung von Zwischenstopps.
- Unterschiedliche Geschwindigkeiten für Raketen und Drohnen.
- Berücksichtigung von Hin- und Rückflug.
- Erweiterung auf mehrere Sonnensysteme.

8. Wichtige technische Vorgaben

- Bestehende Planetenbewegungen nicht verändern.
- Vorhandene Bahndaten wiederverwenden.
- Keine festen Entfernungen zwischen Planeten hinterlegen.
- Keine zweite Umlaufberechnung erstellen.
- Bestehende Sonnensystemdarstellung unangetastet lassen.

Ziel: Ein gemeinsames dynamisches Entfernungssystem für sämtliche Transportmechaniken in Solar Frontier: Origins.
