<!--

  ______     ___      .______   .___________.    ___       __  .__   __. 
 /      |   /   \     |   _  \  |           |   /   \     |  | |  \ |  | 
|  ,----'  /  ^  \    |  |_)  | `---|  |----`  /  ^  \    |  | |   \|  | 
|  |      /  /_\  \   |   ___/      |  |      /  /_\  \   |  | |  . `  | 
|  `----./  _____  \  |  |          |  |     /  _____  \  |  | |  |\   | 
 \______/__/     \__\ | _|          |__|    /__/     \__\ |__| |__| \__| 
                                                                         
     _______.  ______   ______   .______        ______  __    __         
    /       | /      | /  __  \  |   _  \      /      ||  |  |  |        
   |   (----`|  ,----'|  |  |  | |  |_)  |    |  ,----'|  |__|  |        
    \   \    |  |     |  |  |  | |      /     |  |     |   __   |        
.----)   |   |  `----.|  `--'  | |  |\  \----.|  `----.|  |  |  |        
|_______/     \______| \______/  | _| `._____| \______||__|  |__|        

Designed & developed by captainscor.ch (https://captainscor.ch)

-->
@php
    // What the page looks like is settled before any script runs, so the loading
    // screen does not change colour under the visitor's eyes. The world opens by
    // day, on paper; every other page wears the visitor's theme (see the script below).
    $opensInWorld = ($page['component'] ?? null) === 'World';
    $opensOnLanding = ($page['component'] ?? null) === 'Welcome';
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['page-world' => $opensInWorld, 'page-welcome' => $opensOnLanding])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, viewport-fit=cover, initial-scale=1, minimal-ui, maximum-scale=1, user-scalable=no">

        @if (config('app.origin_trial_token'))
            <meta http-equiv="origin-trial" content="{{ config('app.origin_trial_token') }}">
        @endif

        <title inertia>Daniel Schmier</title>

        <meta content="Daniel Schmier" name="author" />
        <meta name="description" content="Personal website, portfolio, blog, and code playground of Daniel Schmier." inertia />

        <meta name="theme-color" content="{{ $opensInWorld ? '#f2f0ef' : '#040e0c' }}">

        <script>
            // The visitor's theme, before the first paint. The site is dark until they
            // pick another one (composables/useTheme.ts). In the world the flight sets
            // light and dark by its time of day; only where it does not fly, for a
            // visitor who asked for less motion, the world wears the theme as well.
            (function () {
                var root = document.documentElement;

                try {
                    if (root.classList.contains('page-world') && !matchMedia('(prefers-reduced-motion: reduce)').matches) return;

                    var theme = localStorage.getItem('vueuse-color-scheme') || 'dark';

                    if (theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)) {
                        root.classList.add('dark');
                    }
                } catch (error) {
                    // No access to the storage: the site's own default
                    root.classList.add('dark');
                }
            })();
        </script>

        <link rel="manifest" href="/img/favicons/site.webmanifest" />
        <link rel="icon" type="image/png" href="/img/favicons/favicon-96x96.png" sizes="96x96" />
        <link rel="icon" type="image/svg+xml" href="/img/favicons/favicon.svg" />
        <link rel="shortcut icon" href="/img/favicons/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/img/favicons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-title" content="Daniel Schmier – Design Engineer" />

        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">

        <!-- Open Graph / Facebook (Meta) -->
        <meta property="og:type" content="website">
        <meta property="og:url" content="{{ Request::url() }}" inertia>
        <meta inertia property="og:title" content="Daniel Schmier – Design Engineer" inertia>
        <meta property="og:description" content="Personal website, portfolio, blog, and code playground of Daniel Schmier." inertia>
        <meta property="og:image" content="{{ asset('img/captainscorch_meta.jpg') }}">

        <!-- Twitter (X) -->
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:url" content="{{ Request::url() }}" inertia>
        <meta inertia name="twitter:title" content="Daniel Schmier – Design Engineer" inertia>
        <meta name="twitter:description" content="Personal website, portfolio, blog, and code playground of Daniel Schmier." inertia>
        <meta name="twitter:image" content="{{ asset('img/captainscorch_meta.jpg') }}">

        @routes
        @vite(['resources/js/app.ts', "resources/js/pages/{$page['component']}.vue"])
        @inertiaHead
    </head>
    <body>
        <noscript>
            <div class="text-center p-4">
                JavaScript is required to use this app. Please enable JavaScript in your browser.
            </div>
        </noscript>
        @inertia
    </body>
</html>
