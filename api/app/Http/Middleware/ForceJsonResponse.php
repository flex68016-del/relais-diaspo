<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ForceJsonResponse
{
    /**
     * Force les réponses JSON sur les routes API : sans en-tête Accept,
     * Laravel tenterait une redirection vers la route « login » inexistante
     * et renverrait une 500 au lieu d'un 401.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $request->headers->set('Accept', 'application/json');

        return $next($request);
    }
}
