<?php

namespace App\Modules\Moderation;

readonly class DetectionResult
{
    /**
     * @param  array<int, string>  $matchedRules
     */
    public function __construct(
        public bool $isBlocked,
        public int $score,
        public string $category,
        public array $matchedRules,
        public string $filteredText,
        public ?string $warning,
    ) {}
}
