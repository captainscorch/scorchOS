---
slug: liquid-glass-svg-filter
title: 'Liquid Glass im Web mit einem einzigen SVG-Filter'
excerpt: 'Aave Labs hat gezeigt, wie sie Liquid Glass mit einem SVG-Filter ins Web bringen. Code gab es keinen, also habe ich es selbst nachgebaut – Brechung, Licht und einen WebGL-Weg für Video – und bin dabei auf eine Eigenheit von Safari gestoßen, an der der naheliegende Ansatz scheitert.'
tags: ['UI', 'SVG', 'Filter', 'WebGL', 'Design-Engineering', 'Vue']
---

Seit Apple Liquid Glass vorgestellt hat, ist Glas überall zurück. Im Web endet es aber meist bei `backdrop-filter: blur()`. Milchglas macht unscharf, was dahinter liegt. Echtes Glas bricht es. Genau diese Brechung lässt das Material echt wirken, und genau die liefert CSS nicht.

Aave Labs hat vor Kurzem beschrieben, wie sie [Glas fürs Web bauen](https://aave.com/design/building-glass-for-the-web), und mich hat überrascht, wie klein der Ansatz ist. Der ganze Effekt hängt an einem einzigen SVG-Filter. Code haben sie nicht veröffentlicht, also habe ich es in Vue nachgebaut: die Brechung, das Licht am Rand und einen WebGL-Weg für Video. Unterwegs bin ich auf eine Eigenheit von Safari gestoßen, an der der naheliegende Aufbau scheitert.

::interactive[GlassDemo]

## Brechung heißt Pixel verschieben

Der Baustein heißt `feDisplacementMap`. Er bekommt zwei Bilder: den Inhalt, der verzerrt werden soll, und eine Map, die für jedes Pixel festlegt, wie weit es wandert. Für jedes Pixel im Ergebnis liest der Filter die Map und holt sich die Quelle von einer versetzten Stelle:

```
x' = x + scale × (Rot − 0,5)
y' = y + scale × (Grün − 0,5)
```

Ein Wert von 128 in Rot und Grün heißt: Das Pixel bleibt, wo es ist. Alles darüber oder darunter verschiebt die Stelle in die eine oder andere Richtung. Eine Linse ist also nur ein Bild, das überall neutral grau ist, außer dort, wo das Glas sitzt. Schalte in der Demo „Show map“ ein, dann siehst du es: grau in der Mitte, Farbe nur am Rand.

Daraus folgt die wichtigste Entscheidung. Der Filter sitzt nicht auf dem Glas, sondern auf dem Inhalt dahinter. Naheliegend wäre `backdrop-filter` mit einem SVG-Filter, laut Aaves Vergleich klappt das aber nur in Chromium. Filtert man den Inhalt selbst, läuft es in Chromium, Safari und Firefox.

Ein Attribut ist wichtiger, als es aussieht: `color-interpolation-filters="sRGB"`. Ohne das Attribut rechnen Browser die Map erst in lineares RGB um, und 128 bedeutet dann nicht mehr null.

## Die Map zeichnen

Die Map entsteht aus der Form des Glases. Für jedes Pixel in der Pille berechne ich zwei Dinge: wie weit es vom Rand entfernt ist und in welche Richtung der Rand zeigt. Innerhalb der Kante zeigt der Versatz nach außen und wird zum Rand hin stärker. So zieht das Glas alles, was knapp außerhalb liegt, in seine Kante – genau wie eine echte Linse ihre Umgebung an den Rand drückt. In der Mitte ist der Versatz null, dort scheint der Inhalt unverändert durch.

Einen Trick von Aave habe ich direkt übernommen: Eine Pille ist auf beiden Achsen symmetrisch, also reicht es, das obere linke Viertel zu berechnen. Die anderen drei sind gespiegelte Kopien, bei denen der horizontale oder vertikale Versatz das Vorzeichen wechselt. Das spart drei Viertel der Rechenarbeit pro Pixel. Auf einem Retina-Bildschirm entsteht die Map in doppelter Auflösung, denn eine hochskalierte 1×-Map zeigt Stufen am Rand. Mit Licht (dazu unten mehr) dauerte das Berechnen in meinen Tests etwa 1 bis 8 Millisekunden bei 1× und 5 bis 17 bei 2×. Das PNG entsteht danach asynchron mit `toBlob`, eine neue Form blockiert die Seite also nie.

## Safari zählt von woanders

Meine erste Version hat die Map mit `x` und `y` am `feImage` platziert und jeden Durchgang auf einen Bereich in Linsengröße begrenzt. In Chrome und Firefox lief das einwandfrei. In WebKit verschwand der Inhalt komplett.

Es hat ein paar Versuche gebraucht, bis der Grund klar war. Bei einem SVG-Filter auf einem HTML-Element messen Chrome und Firefox die Koordinaten ab der Ecke des Elements. WebKit misst ab der Ecke des Dokuments. Dasselbe `x="120"` landet also an einer ganz anderen Stelle, und eine Filterregion von `0 0 818 320` deckt das Element nicht einmal ab. Dazu kommt: WebKit bemisst die Bezugsbox des Filters an den überstehenden Kindelementen, auch wenn sie abgeschnitten sind.

Die Lösung: Der Filter bekommt gar keine Koordinaten. Er sitzt auf einer Kopie des Inhalts, die genau so groß ist wie die Bühne. Das erste `feOffset` holt den Teil unter der Linse in eine kleine Box am Ursprung. Dort passiert die ganze Arbeit, und ein zweites `feOffset` setzt das Ergebnis zurück. Ein Abstand bedeutet in jeder Engine dasselbe, eine Position nicht.

```html
<filter id="glass" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">
    <!-- Arbeitsbox am Ursprung: Linse plus Rand, nirgends x oder y. -->
    <feFlood width="348" height="232" flood-color="rgb(128, 128, 128)" result="neutral" />
    <feImage width="348" height="232" href="lens-map.png" preserveAspectRatio="none" result="lens" />
    <feComposite in="lens" in2="neutral" operator="over" result="map" />
    <!-- Den Inhalt unter der Linse an den Ursprung holen … -->
    <feOffset in="SourceGraphic" dx="-96" dy="8" width="348" height="232" result="under-lens" />
    <feDisplacementMap in="under-lens" in2="map" scale="28" xChannelSelector="R" yChannelSelector="G" result="glass" />
    <feComposite in="glass" in2="lens" operator="in" result="clipped" />
    <!-- … und das Ergebnis dorthin zurücksetzen, wo das Glas liegt. -->
    <feOffset in="clipped" dx="96" dy="-8" width="818" height="320" />
</filter>
```

Wenn du das Glas ziehst, ändern sich jetzt nur zwei Zahlen an zwei `feOffset`. Die Map bleibt gleich und alles andere auch. Die Arbeitsbox hält außerdem jeden Durchgang auf Linsengröße, wie es Aave beim Glanzlicht macht. Zwei weitere Eigenheiten von Safari aus Aaves Artikel habe ich berücksichtigt: Safari cacht das Ergebnis eines Filters über seine ID, also bekommt jede neue Map einen Filter mit neuer ID. Und es gibt eine Größengrenze für gefilterte Inhalte, die von Version und Plattform abhängt.

Getestet habe ich das in WebKit, Chrome und Firefox über Playwright. Das ist dieselbe Engine wie Safari, aber kein echtes iPhone – der letzte Test auf einem echten Gerät steht noch aus.

## Der Regenbogen am Rand

Echtes Glas bricht Licht je nach Wellenlänge leicht unterschiedlich, deshalb entsteht am Rand ein feiner Farbsaum. Ich ahme das mit drei Verschiebungen nach: Rot wandert die volle Strecke, Grün und Blau etwas weniger. Eine Farbmatrix behält aus jedem Durchgang nur einen Kanal, danach werden die drei wieder addiert. In der Mitte der Linse liegen alle drei Durchgänge übereinander, der Saum erscheint also nur dort, wo das Glas wirklich etwas bricht.

## Licht am Rand

Aave beleuchtet den Rand in einem eigenen Filter-Durchgang, und meine erste Fassung hat das genauso gemacht. Neben der Displacement-Map schreibt dieselbe Schleife eine Höhenkarte: flach in der Mitte, über die Kante als Viertelkreis abfallend. `feSpecularLighting` las diese Höhe als Oberfläche und beleuchtete sie mit zwei entfernten Lichtquellen – einer starken von oben links und einem schwächeren Gegenlicht von unten rechts. Auf einem Retina-Bildschirm wirkte der Rand dann körnig. Jeder Filter-Schritt speichert 8 Bit pro Kanal, und wo der Rand flach ausläuft, macht das Licht die kleinen Höhenstufen als Struktur sichtbar.

Deshalb rechnet jetzt dieselbe JavaScript-Schleife das Licht. Sie nutzt dasselbe Modell wie `feSpecularLighting` (Blinn-Phong mit denselben zwei Lichtern), aber mit Gleitkommazahlen, und legt das Ergebnis als fertiges Bild neben die Map. Das geht, weil das Licht nur von der Form des Glases abhängt, nicht vom Inhalt dahinter. Der Filter addiert es nur noch, und neu berechnet wird es nur, wenn sich die Form ändert. Schalte in der Demo „Highlight“ aus, und das Glas wirkt sofort flach.

## Video braucht einen zweiten Weg

Laut Aave wendet Safari keine SVG-Filter auf ein laufendes `<video>` an. Stell die Demo auf „Video“, dann liegt das Glas über meinem Showreel. Dort übernimmt ein WebGL-Canvas in Linsengröße. Es nutzt dieselbe Map, dieselbe Formel und dieselben zwei Lichter: Der Fragment-Shader liest Rot und Grün als Versatz und das fertige Glanzlicht aus Blau. Außerhalb der Linse läuft das Video einfach weiter.

## Warum es nicht auf dieser Seite ist

Nach dem Nachbau habe ich mich gefragt, ob Glas auf captainscor.ch gehört. Vorerst nicht. Der Effekt braucht eine Kopie von allem, was hinter dem Glas liegt, und dieser Inhalt sollte klein und einfach bleiben – das schreibt auch Aave. Diese Seite besteht zum großen Teil aus Portfolio-Raster, Video und Canvas, also genau aus den Inhalten, bei denen der Effekt viel Rechenleistung kostet. Und ich setze Glas lieber dort ein, wo es etwas erklärt, etwa bei einem Bedienelement über dem Inhalt, als es als Trend über alles zu legen.

## Abschließende Gedanken

Mir gefällt an dieser Technik am meisten, wie ehrlich sie ist: keine Unschärfe, die so tut, als wäre sie Glas, sondern Pixel, die genau dorthin wandern, wo Licht sie gebrochen hätte – und ein einziges Bild, das jedem Pixel seinen Weg zeigt.
