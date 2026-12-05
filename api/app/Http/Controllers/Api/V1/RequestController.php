<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Mission;
use App\Models\Offer;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Modules\Moderation\ContactDetectorService;
use App\Support\PlatformNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RequestController extends Controller
{
    public function __construct(private readonly ContactDetectorService $detector) {}

    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $query = ServiceRequest::query()
            ->with(['client', 'offers.intervenant', 'mission.payment'])
            ->latest();

        if ($user->role === 'client') {
            $query->where('client_id', $user->id);
        } elseif ($user->role === 'intervenant') {
            $query->where(function ($q) use ($user): void {
                $q->where('status', 'published')
                    ->orWhereHas('mission', fn ($m) => $m->where('intervenant_id', $user->id));
            });
        }

        $items = $query->get()->map(fn (ServiceRequest $sr) => $this->formatRequest($sr, $user));

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->role !== 'client') {
            return response()->json(['message' => 'Seul un client peut publier une demande.'], 403);
        }

        $validated = $request->validate([
            'type' => ['required', Rule::in(['course', 'service', 'maison', 'construction'])],
            'title' => ['required', 'string', 'max:140'],
            'description' => ['required', 'string', 'max:2000'],
            'budget_max_xof' => ['required', 'integer', 'min:500', 'max:50000000'],
            'city' => ['required', 'string', 'max:80'],
            'address_private' => ['nullable', 'string', 'max:255'],
            'payload' => ['required', 'array'],
        ]);

        // Analyse anti-contact sur titre & description
        $titleCheck = $this->detector->analyze($validated['title']);
        $descCheck = $this->detector->analyze($validated['description']);

        $sr = ServiceRequest::query()->create([
            'client_id' => $user->id,
            'type' => $validated['type'],
            'title' => $titleCheck->filteredText,
            'description' => $descCheck->filteredText,
            'budget_max_xof' => $validated['budget_max_xof'],
            'city' => $validated['city'],
            'address_private' => $validated['address_private'] ?? null,
            'payload' => $validated['payload'],
            'status' => 'published',
        ]);

        $sr->load('client', 'offers.intervenant', 'mission');

        return response()->json([
            'data' => $this->formatRequest($sr, $user),
            'warning' => $titleCheck->warning ?? $descCheck->warning,
        ], 201);
    }

    public function show(Request $request, ServiceRequest $serviceRequest): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $serviceRequest->load('client', 'offers.intervenant', 'mission.payment');

        return response()->json(['data' => $this->formatRequest($serviceRequest, $user)]);
    }

    public function submitOffer(Request $request, ServiceRequest $serviceRequest): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->isApprovedIntervenant()) {
            return response()->json(['message' => 'Votre compte intervenant doit être validé par un responsable.'], 403);
        }

        if ($serviceRequest->status !== 'published') {
            return response()->json(['message' => 'Cette demande n\'accepte plus d\'offres.'], 422);
        }

        $validated = $request->validate([
            'price_xof' => ['required', 'integer', 'min:500', 'max:50000000'],
            'estimated_hours' => ['required', 'integer', 'min:1', 'max:2000'],
            'message' => ['required', 'string', 'max:500'],
            'attachment' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $check = $this->detector->analyze($validated['message']);

        $offer = Offer::query()->create([
            'request_id' => $serviceRequest->id,
            'intervenant_id' => $user->id,
            'price_xof' => $validated['price_xof'],
            'estimated_hours' => $validated['estimated_hours'],
            'message' => $check->filteredText,
            'status' => 'pending',
        ]);

        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $offer->update([
                'attachment_path' => $file->store("offers/{$offer->id}", 'local'),
                'attachment_name' => Str::limit($file->getClientOriginalName(), 120, ''),
            ]);
        }

        $offer->load('intervenant');

        if ($serviceRequest->client !== null) {
            PlatformNotifier::send(
                $serviceRequest->client,
                'offer_received',
                'Nouvelle offre reçue',
                "{$user->pseudonym} a proposé {$offer->price_xof} FCFA pour « {$serviceRequest->title} ».",
                "/requests/{$serviceRequest->id}",
            );
        }

        return response()->json([
            'data' => [
                'id' => $offer->id,
                'request_id' => $offer->request_id,
                'price_xof' => $offer->price_xof,
                'estimated_hours' => $offer->estimated_hours,
                'message' => $offer->message,
                'status' => $offer->status,
                'has_attachment' => $offer->attachment_path !== null,
                'attachment_name' => $offer->attachment_name,
                'intervenant' => $offer->intervenant->toPublicArray(),
            ],
        ], 201);
    }

    public function acceptOffer(Request $request, Offer $offer): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $sr = $offer->request;

        if ($sr->client_id !== $user->id) {
            return response()->json(['message' => 'Accès refusé.'], 403);
        }

        if ($sr->status !== 'published') {
            return response()->json(['message' => 'Une offre a déjà été acceptée pour cette demande.'], 409);
        }

        $deliveryCode = app()->environment('local', 'testing')
            ? '482910'
            : (string) random_int(100000, 999999);

        $mission = DB::transaction(function () use ($sr, $offer, $deliveryCode): Mission {
            $offer->update(['status' => 'accepted']);
            Offer::query()
                ->where('request_id', $sr->id)
                ->where('id', '!=', $offer->id)
                ->update(['status' => 'rejected']);

            $sr->update(['status' => 'assigned']);

            return Mission::query()->create([
                'request_id' => $sr->id,
                'offer_id' => $offer->id,
                'client_id' => $sr->client_id,
                'intervenant_id' => $offer->intervenant_id,
                'status' => 'assigned',
                'delivery_code_hash' => Hash::make($deliveryCode),
                'delivery_code_hint' => $deliveryCode,
            ]);
        });

        PlatformNotifier::send(
            $offer->intervenant,
            'offer_accepted',
            'Votre offre a été retenue',
            "Votre proposition pour « {$sr->title} » a été acceptée. La mission est attribuée.",
            "/missions/{$mission->id}",
        );

        return response()->json([
            'mission_id' => $mission->id,
            'delivery_code' => $deliveryCode,
            'message' => 'Offre acceptée. Veuillez initier le paiement séquestre pour démarrer la mission.',
        ]);
    }

    public function offerAttachment(Request $request, Offer $offer): StreamedResponse|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $isClient = $offer->request?->client_id === $user->id;
        $isOwner = $offer->intervenant_id === $user->id;
        $isStaff = in_array($user->role, ['responsable', 'admin'], true);

        if (! ($isClient || $isOwner || $isStaff) || $offer->attachment_path === null) {
            return response()->json(['message' => 'Pièce jointe introuvable ou accès refusé.'], 403);
        }

        return Storage::disk('local')->response($offer->attachment_path);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatRequest(ServiceRequest $sr, User $viewer): array
    {
        $isAssignedIntervenant = $sr->mission?->intervenant_id === $viewer->id;
        $isOwnerOrAdmin = $sr->client_id === $viewer->id || in_array($viewer->role, ['responsable', 'admin'], true);

        return [
            'id' => $sr->id,
            'type' => $sr->type,
            'title' => $sr->title,
            'description' => $sr->description,
            'budget_max_xof' => $sr->budget_max_xof,
            'city' => $sr->city,
            'address_private' => ($isOwnerOrAdmin || $isAssignedIntervenant) ? $sr->address_private : null,
            'status' => $sr->status,
            'payload' => $sr->payload,
            'client' => $sr->client->toPublicArray(),
            'offers' => $sr->offers->map(fn (Offer $o) => [
                'id' => $o->id,
                'request_id' => $o->request_id,
                'price_xof' => $o->price_xof,
                'estimated_hours' => $o->estimated_hours,
                'message' => $o->message,
                'status' => $o->status,
                'has_attachment' => $o->attachment_path !== null,
                'attachment_name' => $o->attachment_name,
                'intervenant' => $o->intervenant->toPublicArray(),
            ]),
            'mission' => $sr->mission ? [
                'id' => $sr->mission->id,
                'status' => $sr->mission->status,
                'payment' => $sr->mission->payment ? [
                    'id' => $sr->mission->payment->id,
                    'amount_xof' => $sr->mission->payment->amount_xof,
                    'status' => $sr->mission->payment->status,
                    'psp_reference' => $sr->mission->payment->psp_reference,
                ] : null,
            ] : null,
            'created_at' => $sr->created_at?->toIso8601String(),
        ];
    }
}
