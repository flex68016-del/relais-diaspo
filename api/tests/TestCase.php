<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * Variables d'environnement de test.
     *
     * phpunit.xml les définit via <env>, mais PHPUnit n'écrit que $_ENV/putenv :
     * dans le conteneur Docker, les variables injectées par env_file sont aussi
     * présentes dans $_SERVER et priment — les tests tapaient alors la vraie
     * base PostgreSQL (RefreshDatabase la réinitialisait à chaque run).
     */
    private const TEST_ENV = [
        'APP_ENV' => 'testing',
        'APP_KEY' => 'base64:sIykVCWG60c75n8sqDE1CjbwAZtIVm9/QK6VtCggPz0=',
        'APP_MAINTENANCE_DRIVER' => 'file',
        'BCRYPT_ROUNDS' => '4',
        'BROADCAST_CONNECTION' => 'null',
        'CACHE_STORE' => 'array',
        'DB_CONNECTION' => 'sqlite',
        'DB_DATABASE' => ':memory:',
        'DB_URL' => '',
        'MAIL_MAILER' => 'array',
        'QUEUE_CONNECTION' => 'sync',
        'SESSION_DRIVER' => 'array',
        'PULSE_ENABLED' => 'false',
        'TELESCOPE_ENABLED' => 'false',
        'NIGHTWATCH_ENABLED' => 'false',
    ];

    public function createApplication()
    {
        foreach (self::TEST_ENV as $key => $value) {
            $_SERVER[$key] = $value;
            $_ENV[$key] = $value;
            putenv("{$key}={$value}");
        }

        return parent::createApplication();
    }
}
