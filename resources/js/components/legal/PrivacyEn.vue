<script setup lang="ts">
import StorageList from '@/components/legal/StorageList.vue';
</script>

<template>
    <h2>1. In brief</h2>
    <ul>
        <li><strong>Controller</strong> for this website: me, Daniel Schmier (section 2).</li>
        <li>
            <strong>What I process:</strong> technical data that every website visit produces, and whatever you write to me by email yourself. There
            is no contact form, no comments, no newsletter and no user accounts here.
        </li>
        <li><strong>Where:</strong> on a server in Germany, reached through Cloudflare's network.</li>
        <li>
            <strong>No tracking:</strong> without cookies, I count how often each page is viewed and how fast it loads. No profile of you is built.
            The website shows no ads and does not follow you to other websites.
        </li>
        <li>
            <strong>Your rights:</strong> you can ask for access, correction, erasure and more, and object to any processing based on legitimate
            interests (section 8).
        </li>
    </ul>

    <h2>2. Controller</h2>
    <address class="leading-relaxed text-neutral-600 not-italic dark:text-neutral-300">
        Daniel Schmier<br />
        Am Alten Sudhaus 7 a<br />
        34119 Kassel, Germany<br />
        Email: <a href="mailto:hi@captainscor.ch">hi@captainscor.ch</a>
    </address>
    <p>
        Under the General Data Protection Regulation (GDPR), the controller is whoever decides on the purposes and means of processing personal data.
        Personal data is any information that can be linked to you as a person, such as your name, email address or IP address. Please send any
        questions about data protection to the address above.
    </p>

    <h2>3. Hosting and Cloudflare</h2>

    <h3>Hetzner</h3>
    <p>
        The website runs on a server of Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Germany, in a data centre in Germany. The legal
        basis is Art. 6(1)(f) GDPR; my legitimate interest is secure and reliable operation. I have a data processing agreement with Hetzner under
        Art. 28 GDPR, so Hetzner only processes the data on my instructions. More at
        <a href="https://www.hetzner.com/legal/privacy-policy/" target="_blank" rel="noopener noreferrer"
            >https://www.hetzner.com/legal/privacy-policy/</a
        >.
    </p>

    <h3>Cloudflare</h3>
    <p>
        Between your browser and my server sits the network of Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA. Cloudflare resolves
        the website's name, forwards your requests to my server, fends off attacks and keeps cached copies of files ready. To do so, Cloudflare
        processes your IP address and technical details about your browser in transit. To detect attacks, Cloudflare may also use cookies or similar
        signals, but only for that purpose.
    </p>
    <p>
        The legal basis is Art. 6(1)(f) GDPR; my legitimate interest is a secure and fast website. I also have a data processing agreement with
        Cloudflare. Cloudflare is certified under the EU-US Data Privacy Framework (<a
            href="https://www.dataprivacyframework.gov/participant/5666"
            target="_blank"
            rel="noopener noreferrer"
            >https://www.dataprivacyframework.gov/participant/5666</a
        >), and the European Commission's standard contractual clauses apply in addition (section 6). More at
        <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">https://www.cloudflare.com/privacypolicy/</a>.
    </p>

    <h3>Encryption</h3>
    <p>
        Every connection to this website is encrypted with TLS. You can tell by “https://” and the padlock in the address bar. Nobody can read what
        travels between your browser and the website on the way. This does not always apply to ordinary email: please do not send me confidential
        documents unencrypted.
    </p>

    <h2>4. When you visit and when you write to me</h2>

    <h3>Cookies and browser storage</h3>
    <p>
        When you visit, this website sets no cookie and stores nothing else in your browser. The entries below only appear once you change the setting
        in question yourself. None of them holds an identifier, none goes to third parties, and none is used to analyse your behaviour.
    </p>

    <StorageList language="en" />

    <p>
        The <code>home_version</code> cookie keeps a setting you chose yourself. Your browser only sends it to this website, so that it shows you the
        start page you picked. The other two entries likewise only make the website look the way you set it. All three are strictly necessary for this
        function you asked for. I therefore store them without consent (Section 25(2) no. 2 TDDDG, the German Telecommunications Digital Services Data
        Protection Act), and there is no cookie notice here. Where personal data is involved, the legal basis is Art. 6(1)(f) GDPR; my legitimate
        interest is a website that remembers your settings.
    </p>
    <p>
        You can delete the entries or block storage at any time in your browser settings. The website then works just the same, only with its default
        settings.
    </p>

    <h3>Server log</h3>
    <!-- TODO: confirm the web server's log settings (access log on or off, retention) and adjust this block if only an error log is kept. -->
    <p>With every request your browser sends technical details, which the server may record in log files:</p>
    <ul>
        <li>IP address and name of the requesting computer,</li>
        <li>date and time,</li>
        <li>the page visited before (referrer),</li>
        <li>browser, version and operating system.</li>
    </ul>
    <p>
        I need this information to find errors and fend off attacks, and I do not combine it with other data. The legal basis is Art. 6(1)(f) GDPR; my
        legitimate interest is an error-free and secure website.
    </p>

    <h3>Audience measurement with Cloudflare Web Analytics</h3>
    <p>
        With Cloudflare Web Analytics I count how often each page is viewed and measure how fast the pages load. The provider is Cloudflare (section
        3). When a page is delivered, Cloudflare adds a script for this, which your browser loads from a Cloudflare server
        (<code>static.cloudflareinsights.com</code>).
    </p>
    <p>
        According to Cloudflare, the script sets no cookies, stores nothing in your browser, builds no fingerprint from your IP address or user agent
        and does not track individual visitors. It records:
    </p>
    <ul>
        <li>the page viewed, without parameters in the address,</li>
        <li>the page you came from (referrer),</li>
        <li>the country the request comes from,</li>
        <li>type of device, browser and operating system,</li>
        <li>load time measurements.</li>
    </ul>
    <p>
        Your browser sends the measurements to this website (<code>captainscor.ch/cdn-cgi/rum</code>), where Cloudflare receives them. As with every
        request, Cloudflare sees your IP address. I only see aggregated figures by the features listed, and the reports go back six months at most.
    </p>
    <p>
        The legal basis is Art. 6(1)(f) GDPR; my legitimate interest is knowing which content is read and whether the website loads quickly. I do not
        need consent for this, because the measurement works without cookies and without comparable identifiers. If you do not want to be counted,
        block the script in your browser; the website works just the same without it. For the transfer to the USA and the data processing agreement,
        what section 3 says about Cloudflare applies.
    </p>

    <h3>When you email me</h3>
    <p>
        If you write to me, I process your address, your name and your request in order to reply. I do not pass any of it on without your consent. If
        it concerns an order or we are preparing a contract, the legal basis is Art. 6(1)(b) GDPR. For all other messages I rely on Art. 6(1)(f) GDPR;
        my legitimate interest is answering you.
    </p>
    <p>
        I delete your message once your request has been dealt with, or earlier if you ask me to. If it leads to an order, I keep the necessary
        records for as long as tax and commercial law require.
    </p>

    <h3>Links to other websites</h3>
    <p>
        This website links to other websites, for example to my profiles on GitHub, LinkedIn, Instagram and X, to Letterboxd and to the websites of
        the projects shown. These are plain links. The provider in question only learns about you once you follow a link; from then on its privacy
        policy applies.
    </p>

    <h2>5. Third-party services and content</h2>

    <h3>Fonts, images and videos</h3>
    <p>
        The fonts, images and videos of this website are stored on my own server and come from there. No video platforms, map services or social
        networks are embedded. Loading a page therefore connects your browser to no other provider, apart from the audience measurement script
        (section 4).
    </p>

    <h3>3D files in the playground</h3>
    <p>
        The playground has an experiment into which you can load a 3D file of your own. The file stays in your browser and is not sent to me. If it is
        compressed with the “Draco” method, your browser fetches the matching decoder from a server of Google Ireland Limited, Gordon House, Barrow
        Street, Dublin 4, Ireland (<code>www.gstatic.com</code>). Google sees your IP address in the process. Without such a file, this request does
        not happen. The legal basis is Art. 6(1)(f) GDPR; my legitimate interest is that the experiment works with common 3D files.
    </p>

    <h2>6. Recipients and transfers outside the EU</h2>
    <p>
        Apart from me, only the service providers named in this policy receive data, and only to the extent described. Beyond that, I only pass data
        on if a law requires me to, for example to tax authorities, or if it is necessary to enforce legal claims.
    </p>
    <p>
        Cloudflare and Google are based in the USA or belong to US groups. For companies certified under the EU-US Data Privacy Framework, the
        European Commission has found an adequate level of data protection (Art. 45 GDPR). Where that does not apply, the transfer relies on the
        European Commission's standard contractual clauses (Art. 46(2)(c) GDPR).
    </p>

    <h2>7. Retention</h2>
    <p>
        I only keep personal data for as long as I need it for the purpose in question. Where this policy names a period, that period applies. If you
        ask for erasure, I delete the data unless a law obliges me to keep it, for example tax or commercial law. In that case I block the data for
        any other use and delete it once the period has expired.
    </p>

    <h2>8. Your rights</h2>
    <p>You have the right to</p>
    <ul>
        <li><strong>access</strong> the data I hold about you, its origin, recipients and purpose (Art. 15 GDPR),</li>
        <li><strong>correction</strong> of wrong or incomplete data (Art. 16 GDPR),</li>
        <li><strong>erasure</strong> (Art. 17 GDPR), unless an obligation to keep the data stands in the way,</li>
        <li><strong>restriction</strong> of processing (Art. 18 GDPR), for example while I check whether your data is correct,</li>
        <li>
            <strong>data portability</strong> (Art. 20 GDPR): data you gave me and that I process automatically because you consented or a contract
            requires it, you receive in a common, machine-readable format,
        </li>
        <li>
            <strong>withdraw</strong> consent at any time with effect for the future (Art. 7(3) GDPR). This website currently does not ask for
            consent.
        </li>
    </ul>
    <p>To do so, write to me at the address in section 2. I reply within one month and charge nothing for it.</p>

    <h3>Your right to object (Art. 21 GDPR)</h3>
    <div class="space-y-4 rounded-2xl border border-neutral-200 px-6 py-5 dark:border-white/10">
        <p>
            <strong
                >If I process your data on the basis of a legitimate interest (Art. 6(1)(f) GDPR), you can object at any time on grounds relating to
                your particular situation.</strong
            >
            I then stop processing the data, unless I can show compelling legitimate grounds that outweigh your interests, or I need the data to
            establish, exercise or defend legal claims.
        </p>
        <p>
            <strong>If I use your data for direct marketing, you can object to this at any time without giving reasons.</strong>
            I then no longer use it for that purpose.
        </p>
    </div>

    <h3>Complaint to a supervisory authority</h3>
    <p>
        You can complain to any data protection supervisory authority, in particular in the member state where you live, work or where the
        infringement took place. The authority responsible for me is:
    </p>
    <address class="leading-relaxed text-neutral-600 not-italic dark:text-neutral-300">
        Der Hessische Beauftragte für Datenschutz und Informationsfreiheit<br />
        Wilhelmstraße 7<br />
        65185 Wiesbaden, Germany<br />
        <a href="https://datenschutz.hessen.de" target="_blank" rel="noopener noreferrer">https://datenschutz.hessen.de</a>
    </address>

    <h3>No obligation to provide data</h3>
    <p>
        You do not have to give me any data. Without your email address, however, I cannot reply to you. I do not make automated decisions within the
        meaning of Art. 22 GDPR.
    </p>

    <h2>9. Date of this privacy policy</h2>
    <p>
        This privacy policy is dated December 2026. I update it when the website or the law changes. The version shown here is the one that applies.
    </p>
</template>
