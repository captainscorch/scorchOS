<?php

use App\Http\Middleware\AddMarkdownAlternateLinkHeader;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RedirectTrailingSlash;
use App\Http\Middleware\ServeMarkdownTwin;
use App\Http\Middleware\VaryHomeByVisitor;
use App\Services\HomeVersion;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->prepend(RedirectTrailingSlash::class);

        // Written by the Classic/World switch in the browser, read as plain text
        $middleware->encryptCookies(except: [HomeVersion::COOKIE]);

        // The site has no login and no form, so it keeps no session and needs
        // no CSRF token. Without these three, a page sets no cookie at all; the
        // only one left is the visitor's own choice of start page (HomeVersion).
        $middleware->web(remove: [
            StartSession::class,
            ShareErrorsFromSession::class,
            ValidateCsrfToken::class,
        ]);

        $middleware->web(append: [
            ServeMarkdownTwin::class,
            VaryHomeByVisitor::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            AddMarkdownAlternateLinkHeader::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
