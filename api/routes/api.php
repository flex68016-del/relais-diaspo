<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BackofficeController;
use App\Http\Controllers\Api\V1\CallController;
use App\Http\Controllers\Api\V1\ChatController;
use App\Http\Controllers\Api\V1\MissionController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\PaymentController;
use App\Http\Controllers\Api\V1\PspWebhookController;
use App\Http\Controllers\Api\V1\RequestController;
use Illuminate\Broadcasting\BroadcastController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Routes publiques (montées sous /api/v1 via apiPrefix dans bootstrap/app.php)
|--------------------------------------------------------------------------
*/
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/webhooks/psp', [PspWebhookController::class, 'store']);

/*
|--------------------------------------------------------------------------
| Routes authentifiées (Sanctum)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::patch('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::patch('/auth/preferences', [AuthController::class, 'updatePreferences']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::delete('/auth/me', [AuthController::class, 'deleteMe']);
    Route::post('/auth/verify-otp', [AuthController::class, 'verifyOtp'])->middleware('throttle:5,1');

    // Autorisation des canaux privés Reverb (protocole Pusher) pour le SPA.
    Route::match(['get', 'post'], '/broadcasting/auth', [BroadcastController::class, 'authenticate']);

    Route::get('/requests', [RequestController::class, 'index']);
    Route::post('/requests', [RequestController::class, 'store']);
    Route::get('/requests/{serviceRequest}', [RequestController::class, 'show']);
    Route::post('/requests/{serviceRequest}/offers', [RequestController::class, 'submitOffer']);
    Route::post('/offers/{offer}/accept', [RequestController::class, 'acceptOffer']);
    Route::get('/offers/{offer}/attachment', [RequestController::class, 'offerAttachment']);

    Route::get('/missions', [MissionController::class, 'index']);
    Route::get('/missions/{mission}', [MissionController::class, 'show']);
    Route::post('/missions/{mission}/steps', [MissionController::class, 'addStep']);
    Route::get('/missions/{mission}/steps/{step}/proof', [MissionController::class, 'proofFile']);
    Route::post('/missions/{mission}/deliver', [MissionController::class, 'deliver']);
    Route::get('/missions/{mission}/messages', [ChatController::class, 'index']);
    Route::post('/missions/{mission}/messages', [ChatController::class, 'store'])->middleware('throttle:30,1');
    Route::post('/missions/{mission}/call-token', [CallController::class, 'callToken']);

    Route::post('/payments', [PaymentController::class, 'store'])->middleware('throttle:10,1');
    Route::post('/payments/{payment}/confirm', [PaymentController::class, 'confirm'])->middleware('throttle:10,1');
    Route::post('/payments/{payment}/dispute', [PaymentController::class, 'dispute'])->middleware('throttle:10,1');

    /*
    |--------------------------------------------------------------------------
    | Back-office (responsable / admin)
    |--------------------------------------------------------------------------
    */
    Route::middleware('role:responsable,admin')->prefix('backoffice')->group(function (): void {
        Route::get('/stats', [BackofficeController::class, 'stats']);
        Route::get('/intervenants', [BackofficeController::class, 'intervenants']);
        Route::post('/intervenants/{intervenant}/review', [BackofficeController::class, 'reviewIntervenant']);
        Route::get('/alerts', [BackofficeController::class, 'alerts']);
        Route::post('/alerts/{alert}/review', [BackofficeController::class, 'reviewAlert']);
        Route::get('/disputes', [BackofficeController::class, 'disputes']);
        Route::post('/disputes/{dispute}/resolve', [BackofficeController::class, 'resolveDispute']);
    });
});
