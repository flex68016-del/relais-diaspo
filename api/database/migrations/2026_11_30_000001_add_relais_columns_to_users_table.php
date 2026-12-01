<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('pseudonym')->unique()->after('id');
            $table->string('phone')->nullable()->unique()->after('email');
            $table->string('role', 20)->default('client')->after('password');
            $table->string('otp_code_hash')->nullable();
            $table->timestamp('otp_verified_at')->nullable();
            $table->timestamp('consent_accepted_at')->nullable();
            $table->timestamp('restricted_until')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'pseudonym',
                'phone',
                'role',
                'otp_code_hash',
                'otp_verified_at',
                'consent_accepted_at',
                'restricted_until',
            ]);
        });
    }
};
