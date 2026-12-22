<script setup lang="ts">
import StorageList from '@/components/legal/StorageList.vue';
</script>

<template>
    <h2>1. Kurz zusammengefasst</h2>
    <ul>
        <li><strong>Verantwortlich</strong> für diese Website bin ich, Daniel Schmier (Abschnitt 2).</li>
        <li>
            <strong>Was ich verarbeite:</strong> technische Daten, die beim Aufruf jeder Website anfallen, und das, was Sie mir selbst per E-Mail
            schreiben. Ein Kontaktformular, Kommentare, einen Newsletter oder Benutzerkonten gibt es hier nicht.
        </li>
        <li><strong>Wo:</strong> auf einem Server in Deutschland, erreichbar über das Netzwerk von Cloudflare.</li>
        <li>
            <strong>Keine Verfolgung:</strong> Ich zähle ohne Cookies, wie oft welche Seite aufgerufen wird und wie schnell sie lädt. Ein Profil von
            Ihnen entsteht dabei nicht. Die Website zeigt keine Werbung und folgt Ihnen nicht auf andere Websites.
        </li>
        <li>
            <strong>Ihre Rechte:</strong> Sie können Auskunft, Berichtigung, Löschung und mehr verlangen und jeder Verarbeitung auf Grundlage
            berechtigter Interessen widersprechen (Abschnitt 8).
        </li>
    </ul>

    <h2>2. Verantwortlicher</h2>
    <address class="leading-relaxed text-neutral-600 not-italic dark:text-neutral-300">
        Daniel Schmier<br />
        Am Alten Sudhaus 7 a<br />
        34119 Kassel<br />
        E-Mail: <a href="mailto:hi@captainscor.ch">hi@captainscor.ch</a>
    </address>
    <p>
        Verantwortlich im Sinne der Datenschutz-Grundverordnung (DSGVO) ist, wer über Zweck und Mittel einer Verarbeitung personenbezogener Daten
        entscheidet. Personenbezogen sind alle Angaben, die sich auf Sie als Person beziehen lassen, etwa Ihr Name, Ihre E-Mail-Adresse oder Ihre
        IP-Adresse. Fragen zum Datenschutz schicken Sie mir bitte an die Adresse oben.
    </p>

    <h2>3. Hosting und Cloudflare</h2>

    <h3>Hetzner</h3>
    <p>
        Die Website liegt auf einem Server der Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, in einem Rechenzentrum in Deutschland.
        Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist ein sicherer und verlässlicher Betrieb. Mit Hetzner besteht
        ein Vertrag über Auftragsverarbeitung nach Art. 28 DSGVO, Hetzner verarbeitet die Daten also nur nach meinen Weisungen. Mehr unter
        <a href="https://www.hetzner.com/de/legal/privacy-policy/" target="_blank" rel="noopener noreferrer"
            >https://www.hetzner.com/de/legal/privacy-policy/</a
        >.
    </p>

    <h3>Cloudflare</h3>
    <p>
        Zwischen Ihrem Browser und meinem Server steht das Netzwerk der Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA. Cloudflare
        löst den Namen der Website auf, leitet Ihre Anfragen an meinen Server weiter, wehrt Angriffe ab und hält Dateien zwischengespeichert bereit.
        Dafür verarbeitet Cloudflare im Durchlauf Ihre IP-Adresse und technische Angaben zu Ihrem Browser. Um Angriffe zu erkennen, kann Cloudflare
        dabei auch Cookies oder ähnliche Merkmale nutzen, aber nur für diesen Zweck.
    </p>
    <p>
        Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist eine sichere und schnelle Website. Auch mit Cloudflare besteht
        ein Vertrag über Auftragsverarbeitung. Cloudflare ist nach dem EU-US Data Privacy Framework zertifiziert (<a
            href="https://www.dataprivacyframework.gov/participant/5666"
            target="_blank"
            rel="noopener noreferrer"
            >https://www.dataprivacyframework.gov/participant/5666</a
        >), zusätzlich gelten die Standardvertragsklauseln der EU-Kommission (Abschnitt 6). Mehr unter
        <a href="https://www.cloudflare.com/de-de/privacypolicy/" target="_blank" rel="noopener noreferrer"
            >https://www.cloudflare.com/de-de/privacypolicy/</a
        >.
    </p>

    <h3>Verschlüsselung</h3>
    <p>
        Jede Verbindung zu dieser Website ist per TLS verschlüsselt. Sie erkennen das an „https://“ und dem Schloss in der Adresszeile. Was zwischen
        Ihrem Browser und der Website hin- und hergeht, kann unterwegs niemand mitlesen. Für normale E-Mails gilt das nicht in jedem Fall: Schicken
        Sie mir vertrauliche Unterlagen bitte nicht unverschlüsselt.
    </p>

    <h2>4. Beim Besuch und wenn Sie mir schreiben</h2>

    <h3>Cookies und Speicher im Browser</h3>
    <p>
        Bei einem Besuch setzt diese Website keinen Cookie und legt auch sonst nichts in Ihrem Browser ab. Die Einträge unten entstehen erst, wenn Sie
        die jeweilige Einstellung selbst ändern. Keiner enthält eine Kennung, keiner geht an Dritte, und keiner dient dazu, Ihr Verhalten auszuwerten.
    </p>

    <StorageList language="de" />

    <p>
        Der Cookie <code>home_version</code> hält eine Einstellung fest, die Sie selbst gewählt haben. Ihr Browser schickt ihn nur an diese Website,
        damit sie Ihnen die gewählte Startseite zeigt. Die beiden anderen Einträge sorgen ebenso nur dafür, dass die Website so aussieht, wie Sie sie
        eingestellt haben. Alle drei sind für diese von Ihnen gewünschte Funktion unbedingt nötig. Ich speichere sie deshalb ohne Einwilligung (§ 25
        Abs. 2 Nr. 2 TDDDG), und einen Cookie-Hinweis gibt es hier nicht. Soweit dabei personenbezogene Daten anfallen, ist Rechtsgrundlage Art. 6
        Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist eine Website, die sich Ihre Einstellungen merkt.
    </p>
    <p>
        In den Einstellungen Ihres Browsers können Sie die Einträge jederzeit löschen oder das Speichern sperren. Die Website funktioniert dann
        genauso, nur mit den Voreinstellungen.
    </p>

    <h3>Server-Protokoll</h3>
    <!-- TODO: confirm the web server's log settings (access log on or off, retention) and adjust this block if only an error log is kept. -->
    <p>Bei jedem Aufruf schickt Ihr Browser technische Angaben mit, die der Server in Protokolldateien festhalten kann:</p>
    <ul>
        <li>IP-Adresse und Name des anfragenden Rechners,</li>
        <li>Datum und Uhrzeit,</li>
        <li>die zuvor besuchte Seite (Referrer),</li>
        <li>Browser, Version und Betriebssystem.</li>
    </ul>
    <p>
        Ich brauche diese Angaben, um Fehler zu finden und Angriffe abzuwehren, und führe sie nicht mit anderen Daten zusammen. Rechtsgrundlage ist
        Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist eine fehlerfreie und sichere Website.
    </p>

    <h3>Reichweitenmessung mit Cloudflare Web Analytics</h3>
    <p>
        Mit Cloudflare Web Analytics zähle ich, wie oft welche Seite aufgerufen wird, und messe, wie schnell die Seiten laden. Anbieter ist Cloudflare
        (Abschnitt 3). Beim Ausliefern einer Seite fügt Cloudflare dafür ein Script ein, das Ihr Browser von einem Server von Cloudflare lädt
        (<code>static.cloudflareinsights.com</code>).
    </p>
    <p>
        Laut Cloudflare setzt das Script keine Cookies, legt nichts im Speicher Ihres Browsers ab, bildet keinen Fingerabdruck aus IP-Adresse oder
        Browserkennung und verfolgt keine einzelnen Besucher. Es erfasst:
    </p>
    <ul>
        <li>die aufgerufene Seite, ohne Parameter in der Adresse,</li>
        <li>die Seite, von der Sie kommen (Referrer),</li>
        <li>das Land, aus dem der Aufruf kommt,</li>
        <li>Art des Geräts, Browser und Betriebssystem,</li>
        <li>Messwerte zur Ladezeit.</li>
    </ul>
    <p>
        Ihr Browser schickt die Messwerte an diese Website (<code>captainscor.ch/cdn-cgi/rum</code>), wo Cloudflare sie annimmt. Wie bei jedem Aufruf
        sieht Cloudflare dabei Ihre IP-Adresse. Ich sehe nur zusammengefasste Zahlen nach den genannten Merkmalen, und die Auswertung reicht höchstens
        sechs Monate zurück.
    </p>
    <p>
        Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist zu wissen, welche Inhalte gelesen werden und ob die Website
        schnell lädt. Eine Einwilligung brauche ich dafür nicht, weil die Messung ohne Cookies und ohne vergleichbare Kennungen auskommt. Möchten Sie
        nicht mitgezählt werden, blockieren Sie das Script in Ihrem Browser; die Website funktioniert ohne es genauso. Für die Übermittlung in die USA
        und den Vertrag über Auftragsverarbeitung gilt, was in Abschnitt 3 zu Cloudflare steht.
    </p>

    <h3>Wenn Sie mir eine E-Mail schreiben</h3>
    <p>
        Schreiben Sie mir, verarbeite ich Ihre Adresse, Ihren Namen und Ihr Anliegen, um Ihnen zu antworten. Ohne Ihre Einwilligung gebe ich davon
        nichts weiter. Geht es um einen Auftrag oder bereiten wir einen Vertrag vor, ist Rechtsgrundlage Art. 6 Abs. 1 lit. b DSGVO. Bei allen anderen
        Nachrichten stütze ich mich auf Art. 6 Abs. 1 lit. f DSGVO, mein berechtigtes Interesse ist es, Ihnen zu antworten.
    </p>
    <p>
        Ich lösche Ihre Nachricht, wenn Ihr Anliegen erledigt ist, oder früher, wenn Sie es verlangen. Wird daraus ein Auftrag, bewahre ich die
        nötigen Unterlagen so lange auf, wie es das Steuer- und Handelsrecht verlangt.
    </p>

    <h3>Links zu anderen Websites</h3>
    <p>
        Diese Website verlinkt auf andere Websites, etwa auf meine Profile bei GitHub, LinkedIn, Instagram und X, auf Letterboxd und auf die Websites
        gezeigter Projekte. Das sind einfache Links. Der jeweilige Anbieter erfährt erst von Ihnen, wenn Sie einem Link folgen; ab dann gilt seine
        Datenschutzerklärung.
    </p>

    <h2>5. Dienste und Inhalte Dritter</h2>

    <h3>Schriften, Bilder und Videos</h3>
    <p>
        Schriften, Bilder und Videos dieser Website liegen auf meinem eigenen Server und kommen von dort. Videoplattformen, Kartendienste oder soziale
        Netzwerke sind nicht eingebettet. Beim Laden einer Seite verbindet sich Ihr Browser deshalb mit keinem anderen Anbieter, abgesehen vom Script
        der Reichweitenmessung (Abschnitt 4).
    </p>

    <h3>3D-Dateien im Playground</h3>
    <p>
        Im Playground gibt es ein Experiment, in das Sie eine eigene 3D-Datei laden können. Die Datei bleibt in Ihrem Browser und wird nicht an mich
        übertragen. Ist sie mit dem Verfahren „Draco“ komprimiert, holt Ihr Browser den passenden Decoder von einem Server der Google Ireland Limited,
        Gordon House, Barrow Street, Dublin 4, Irland (<code>www.gstatic.com</code>). Dabei sieht Google Ihre IP-Adresse. Ohne eine solche Datei
        findet dieser Abruf nicht statt. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist, dass das Experiment mit
        gängigen 3D-Dateien funktioniert.
    </p>

    <h2>6. Empfänger und Übermittlung außerhalb der EU</h2>
    <p>
        Außer mir erhalten Daten nur die Dienstleister, die in dieser Erklärung stehen, und zwar nur im beschriebenen Umfang. Darüber hinaus gebe ich
        Daten nur weiter, wenn ein Gesetz mich dazu verpflichtet, etwa gegenüber Finanzbehörden, oder wenn es nötig ist, um Rechtsansprüche
        durchzusetzen.
    </p>
    <p>
        Cloudflare und Google haben ihren Sitz in den USA oder gehören zu US-Konzernen. Für Unternehmen, die nach dem EU-US Data Privacy Framework
        zertifiziert sind, hat die EU-Kommission ein angemessenes Datenschutzniveau festgestellt (Art. 45 DSGVO). Wo das nicht greift, stützt sich die
        Übermittlung auf die Standardvertragsklauseln der EU-Kommission (Art. 46 Abs. 2 lit. c DSGVO).
    </p>

    <h2>7. Speicherdauer</h2>
    <p>
        Ich speichere personenbezogene Daten nur so lange, wie ich sie für den jeweiligen Zweck brauche. Wo diese Erklärung eine Frist nennt, gilt
        diese. Verlangen Sie die Löschung, lösche ich, außer ein Gesetz verpflichtet mich zur Aufbewahrung, etwa das Steuer- oder Handelsrecht. Dann
        sperre ich die Daten für jede andere Nutzung und lösche sie, sobald die Frist abgelaufen ist.
    </p>

    <h2>8. Ihre Rechte</h2>
    <p>Sie haben das Recht auf</p>
    <ul>
        <li><strong>Auskunft</strong> über die Daten, die ich zu Ihnen speichere, ihre Herkunft, Empfänger und Zweck (Art. 15 DSGVO),</li>
        <li><strong>Berichtigung</strong> falscher oder unvollständiger Daten (Art. 16 DSGVO),</li>
        <li><strong>Löschung</strong> (Art. 17 DSGVO), soweit keine Pflicht zur Aufbewahrung entgegensteht,</li>
        <li><strong>Einschränkung</strong> der Verarbeitung (Art. 18 DSGVO), etwa solange ich prüfe, ob Ihre Daten richtig sind,</li>
        <li>
            <strong>Datenübertragbarkeit</strong> (Art. 20 DSGVO): Daten, die Sie mir gegeben haben und die ich automatisiert verarbeite, weil Sie
            eingewilligt haben oder ein Vertrag es verlangt, erhalten Sie in einem gängigen, maschinenlesbaren Format,
        </li>
        <li>
            <strong>Widerruf</strong> einer Einwilligung, jederzeit und mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO). Diese Website fragt derzeit
            keine Einwilligung ab.
        </li>
    </ul>
    <p>Schreiben Sie mir dafür an die Adresse aus Abschnitt 2. Ich antworte innerhalb eines Monats und berechne dafür nichts.</p>

    <h3>Ihr Widerspruchsrecht (Art. 21 DSGVO)</h3>
    <div class="space-y-4 rounded-2xl border border-neutral-200 px-6 py-5 dark:border-white/10">
        <p>
            <strong
                >Verarbeite ich Ihre Daten auf Grundlage eines berechtigten Interesses (Art. 6 Abs. 1 lit. f DSGVO), können Sie jederzeit
                widersprechen, wenn sich dafür Gründe aus Ihrer besonderen Situation ergeben.</strong
            >
            Ich verarbeite die Daten dann nicht mehr, außer ich weise zwingende schutzwürdige Gründe nach, die Ihre Interessen überwiegen, oder ich
            brauche die Daten, um Rechtsansprüche geltend zu machen, auszuüben oder zu verteidigen.
        </p>
        <p>
            <strong>Nutze ich Ihre Daten für Direktwerbung, können Sie dem jederzeit ohne Begründung widersprechen.</strong>
            Ich verwende sie dann nicht mehr für diesen Zweck.
        </p>
    </div>

    <h3>Beschwerde bei einer Aufsichtsbehörde</h3>
    <p>
        Sie können sich bei jeder Datenschutz-Aufsichtsbehörde beschweren, besonders in dem Mitgliedstaat, in dem Sie wohnen, arbeiten oder in dem der
        Verstoß stattfand. Für mich zuständig ist:
    </p>
    <address class="leading-relaxed text-neutral-600 not-italic dark:text-neutral-300">
        Der Hessische Beauftragte für Datenschutz und Informationsfreiheit<br />
        Wilhelmstraße 7<br />
        65185 Wiesbaden<br />
        <a href="https://datenschutz.hessen.de" target="_blank" rel="noopener noreferrer">https://datenschutz.hessen.de</a>
    </address>

    <h3>Pflicht zur Angabe</h3>
    <p>
        Sie müssen mir keine Daten geben. Ohne Ihre E-Mail-Adresse kann ich Ihnen aber nicht antworten. Automatisierte Entscheidungen im Sinne von
        Art. 22 DSGVO treffe ich nicht.
    </p>

    <h2>9. Stand dieser Datenschutzerklärung</h2>
    <p>
        Diese Datenschutzerklärung hat den Stand Dezember 2026. Ich passe sie an, wenn sich die Website oder die Rechtslage ändert. Es gilt die
        Fassung, die hier steht.
    </p>
</template>
