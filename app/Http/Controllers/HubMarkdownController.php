<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\HubMarkdown;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class HubMarkdownController extends MarkdownExportController
{
    public function __invoke(Request $request, string $page): Response
    {
        $hub = HubMarkdown::fromAppConfig();
        $contents = $hub->render($page, $this->resolveLocale($request));

        if ($contents === null) {
            abort(404);
        }

        return $this->markdownResponse($request, $contents, $hub->htmlUrl($page));
    }
}
