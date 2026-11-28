<?php

use App\Http\Controllers\AgentsMarkdownController;
use App\Http\Controllers\BlogPostMarkdownController;
use App\Http\Controllers\CaseStudyMarkdownController;
use App\Http\Controllers\HubMarkdownController;
use App\Http\Middleware\HandleInertiaRequests;
use App\Services\ContentSlugs;
use App\Services\HomeVersion;
use App\Services\HubMarkdown;
use App\Services\RepositoryActivity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Markdown documents are not Inertia pages, and the Inertia middleware would
// replace their `Vary` header with its own. They are registered ahead of the
// pages so that `/case-study/{slug}.md` wins over `/case-study/{slug}`.
Route::withoutMiddleware(HandleInertiaRequests::class)->group(function () {
    Route::get('/agents.md', AgentsMarkdownController::class)->name('agents.markdown');

    // Twins of the hub pages; the home page answers as /index.md.
    Route::get('/{page}.md', HubMarkdownController::class)
        ->whereIn('page', HubMarkdown::PAGES)
        ->name('hub.markdown');

    // Symfony keeps a dot out of a parameter that is followed by ".md", so a
    // slug like "way.food" would never match without the explicit pattern.
    Route::get('/case-study/{slug}.md', CaseStudyMarkdownController::class)
        ->where('slug', '[^/]+')
        ->name('case-study.markdown');

    Route::get('/blog/{category}/{slug}.md', BlogPostMarkdownController::class)
        ->where('slug', '[^/]+')
        ->name('blog-post.markdown');

    // The footer's commit count and last commit, asked from GitHub by the
    // server (RepositoryActivity) so that no visitor's browser has to.
    Route::get('/commits.json', function (RepositoryActivity $activity) {
        $latest = $activity->latest();

        // An answer without numbers is a failed lookup; nobody should keep it
        return response()
            ->json($latest)
            ->header('Cache-Control', $latest['last'] === null ? 'no-store' : 'public, max-age=600');
    })->name('commits');
});

// The landing page exists twice: told as a flight through the world, and as
// the classic page. `/` picks one for the visitor (HomeVersion); each version
// also has an address of its own, which the switch in the navigation links to.
Route::get('/', function (Request $request) {
    return Inertia::render(HomeVersion::for($request)->component());
})->name('home');

Route::get('/world', function () {
    return Inertia::render(HomeVersion::World->component());
})->name('world');

Route::get('/classic', function () {
    return Inertia::render(HomeVersion::Classic->component());
})->name('classic');

Route::get('/about', function () {
    return Inertia::render('About');
})->name('about');

Route::get('/portfolio', function () {
    return Inertia::render('Portfolio');
})->name('portfolio');

Route::get('/case-study/{slug}', function (ContentSlugs $contentSlugs, string $slug) {
    if (! $contentSlugs->isValidCaseStudy($slug)) {
        abort(404);
    }

    return Inertia::render('CaseStudy', [
        'slug' => $slug,
    ]);
})->name('case-study');

Route::get('/blog', function () {
    return Inertia::render('Blog');
})->name('blog');

Route::get('/playground', function () {
    return Inertia::render('Playground');
})->name('playground');

// The site notice and the privacy policy. German visitors may type the German
// words, so those lead here as well.
Route::get('/imprint', function () {
    return Inertia::render('Imprint');
})->name('imprint');

Route::get('/privacy', function () {
    return Inertia::render('Privacy');
})->name('privacy');

Route::permanentRedirect('/impressum', '/imprint');
Route::permanentRedirect('/datenschutz', '/privacy');

Route::get('/blog/{category}/{slug}', function (ContentSlugs $contentSlugs, string $category, string $slug) {
    if (! $contentSlugs->isValidBlogPost($slug)) {
        abort(404);
    }

    return Inertia::render('BlogPost', [
        'slug' => $slug,
        'category' => $category,
    ]);
})->name('blog-post');

// Uncomment to test specific error pages
// Route::get('/error-testing', function () {
//     abort(500);
// })->name('error-testing');
