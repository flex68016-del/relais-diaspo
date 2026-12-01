<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('intervenant_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('specialty');
            $table->string('id_document_path')->nullable();
            $table->string('status', 20)->default('pending'); // pending, approved, rejected
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_note')->nullable();
            $table->timestamps();
        });

        Schema::create('service_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 20); // course, service, maison, construction
            $table->string('title');
            $table->text('description');
            $table->unsignedInteger('budget_max_xof');
            $table->string('city');
            $table->string('address_private')->nullable();
            $table->json('payload');
            $table->string('status', 20)->default('published'); // published, assigned, cancelled
            $table->timestamps();
        });

        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->constrained('service_requests')->cascadeOnDelete();
            $table->foreignId('intervenant_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('price_xof');
            $table->unsignedInteger('estimated_hours');
            $table->text('message');
            $table->string('status', 20)->default('pending'); // pending, accepted, rejected
            $table->timestamps();
        });

        Schema::create('missions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('request_id')->unique()->constrained('service_requests')->cascadeOnDelete();
            $table->foreignId('offer_id')->unique()->constrained('offers')->cascadeOnDelete();
            $table->foreignId('client_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('intervenant_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 30)->default('assigned');
            $table->string('delivery_code_hash');
            $table->string('delivery_code_hint', 8)->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('mission_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('mission_id')->constrained('missions')->cascadeOnDelete();
            $table->foreignId('actor_id')->constrained('users')->cascadeOnDelete();
            $table->string('step_type', 30);
            $table->text('note');
            $table->string('proof_path')->nullable();
            $table->timestamps();
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('mission_id')->constrained('missions')->cascadeOnDelete();
            $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $table->text('body_original');
            $table->text('body_filtered');
            $table->boolean('is_blocked')->default(false);
            $table->unsignedInteger('moderation_score')->default(0);
            $table->json('matched_rules')->nullable();
            $table->timestamps();
        });

        Schema::create('moderation_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('message_id')->nullable()->constrained('messages')->nullOnDelete();
            $table->string('category', 30);
            $table->unsignedInteger('score');
            $table->string('status', 20)->default('open'); // open, reviewed, dismissed
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('mission_id')->unique()->constrained('missions')->cascadeOnDelete();
            $table->unsignedInteger('amount_xof');
            $table->string('status', 30)->default('INITIE');
            $table->string('psp_reference')->unique();
            $table->string('idempotency_key')->unique();
            $table->string('confirmation_otp_hash')->nullable();
            $table->string('receipt_number')->nullable();
            $table->timestamp('payout_sent_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('payment_ledger_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->constrained('payments')->cascadeOnDelete();
            $table->string('entry_type', 40);
            $table->unsignedInteger('amount_xof');
            $table->string('reference');
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('disputes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->constrained('payments')->cascadeOnDelete();
            $table->foreignId('opened_by')->constrained('users')->cascadeOnDelete();
            $table->text('reason');
            $table->string('status', 20)->default('open'); // open, resolved_release, resolved_refund
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('resolution_note')->nullable();
            $table->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 60);
            $table->string('subject_type', 60);
            $table->unsignedBigInteger('subject_id');
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('disputes');
        Schema::dropIfExists('payment_ledger_entries');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('moderation_alerts');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('mission_steps');
        Schema::dropIfExists('missions');
        Schema::dropIfExists('offers');
        Schema::dropIfExists('service_requests');
        Schema::dropIfExists('intervenant_profiles');
    }
};
