<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\CrisisReviewEvent;
use App\Models\Message;
use App\Models\MoodLog;
use App\Models\User;
use App\Services\Safety\CrisisDetectionService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class MindCareApplicationFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_requires_privacy_acknowledgement_and_email_verification(): void
    {
        config(['auth.email_verification_required' => true]);
        Notification::fake();

        $this->post(route('register.store'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'mindcare-password-123',
            'password_confirmation' => 'mindcare-password-123',
        ])->assertSessionHasErrors('privacy_acknowledged');

        $this->post(route('register.store'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'mindcare-password-123',
            'password_confirmation' => 'mindcare-password-123',
            'privacy_acknowledged' => '1',
        ])->assertRedirect(route('verification.notice'));

        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', ['email' => 'test@example.com']);

        $user = User::query()->where('email', 'test@example.com')->firstOrFail();
        $this->assertNull($user->email_verified_at);
        Notification::assertSentTo($user, VerifyEmail::class);
    }

    public function test_unverified_users_must_verify_before_using_the_app(): void
    {
        config(['auth.email_verification_required' => true]);
        $user = User::factory()->unverified()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertRedirect(route('verification.notice'));

        $verificationUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1($user->getEmailForVerification())]
        );

        $this->get($verificationUrl)
            ->assertRedirect(route('dashboard'))
            ->assertSessionHas('status', 'Your email address has been verified.');

        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->get(route('dashboard'))->assertOk();
    }

    public function test_unverified_users_can_sign_out_from_the_verification_page(): void
    {
        $user = User::factory()->unverified()->create();

        $this->actingAs($user)
            ->post(route('logout'))
            ->assertRedirect(route('login'));

        $this->assertGuest();
    }

    public function test_registration_accepts_a_nine_character_password_with_letters_and_numbers(): void
    {
        config(['auth.email_verification_required' => false]);
        Notification::fake();

        $this->post(route('register.store'), [
            'name' => 'Nine Character User',
            'email' => 'nine@example.com',
            'password' => 'mindcare9',
            'password_confirmation' => 'mindcare9',
            'privacy_acknowledged' => '1',
        ])->assertRedirect(route('dashboard'))
            ->assertSessionHas('status', 'Account created. Email verification is temporarily disabled.');

        $this->assertAuthenticated();
        $this->assertNull(User::query()->where('email', 'nine@example.com')->firstOrFail()->email_verified_at);
        Notification::assertNothingSent();
    }

    public function test_registration_rejects_passwords_shorter_than_nine_characters(): void
    {
        $this->from(route('register'))
            ->post(route('register.store'), [
                'name' => 'Short Password User',
                'email' => 'short@example.com',
                'password' => 'care1234',
                'password_confirmation' => 'care1234',
                'privacy_acknowledged' => '1',
            ])
            ->assertSessionHasErrors('password');

        $this->assertGuest();
    }

    public function test_admin_sign_in_requires_an_existing_admin_account(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@example.com',
            'password' => 'admin-password-123',
            'is_admin' => true,
        ]);

        $this->get(route('admin.login'))
            ->assertOk()
            ->assertSee('Administrator sign in');

        $this->post(route('admin.login.store'), [
            'email' => $admin->email,
            'password' => 'admin-password-123',
        ])->assertRedirect(route('admin.analytics'));

        $this->assertAuthenticatedAs($admin);
    }

    public function test_regular_account_cannot_use_admin_sign_in(): void
    {
        $user = User::factory()->create([
            'email' => 'user@example.com',
            'password' => 'user-password-123',
            'is_admin' => false,
        ]);

        $this->from(route('admin.login'))
            ->post(route('admin.login.store'), [
                'email' => $user->email,
                'password' => 'user-password-123',
            ])
            ->assertRedirect(route('admin.login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_admin_provisioning_rejects_unverified_email_addresses(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'unverified@example.com']);

        $this->artisan('mindcare:admin', ['email' => $user->email])
            ->expectsOutput('Email address must be verified before admin access can be granted.')
            ->assertExitCode(1);

        $this->assertFalse($user->fresh()->is_admin);
    }

    public function test_conversation_history_and_mood_entries_are_private_to_authenticated_user(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $conversation = Conversation::factory()->for($owner)->create();
        MoodLog::factory()->for($owner)->create();

        $this->actingAs($otherUser)
            ->get(route('conversations.show', $conversation))
            ->assertForbidden();

        $this->actingAs($owner)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertSee($conversation->title);
    }

    public function test_conversation_history_uses_bootstrap_pagination(): void
    {
        $user = User::factory()->create();
        Conversation::factory()->count(16)->for($user)->create();

        $this->actingAs($user)
            ->get(route('conversations.index'))
            ->assertOk()
            ->assertSee('page-item', false)
            ->assertDontSee('flex items-center justify-between');
    }

    public function test_dashboard_renders_recent_mood_badge_and_chart_data(): void
    {
        $user = User::factory()->create();
        MoodLog::factory()->for($user)->create([
            'mood' => 'good',
            'intensity' => 4,
            'recorded_at' => now()->subDay(),
        ]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertSee('mood-trends-chart')
            ->assertSee('text-bg-success', false)
            ->assertSee('Good')
            ->assertSee('data-mood-trends', false)
            ->assertSee('last 30 days')
            ->assertSee('AI Reflection Insight')
            ->assertSee('The mood you selected most often in your recent check-ins is good.');
    }

    public function test_dashboard_shows_actionable_empty_states(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertSee('No conversations yet.')
            ->assertSee('No mood entries recorded.')
            ->assertSee('Start your first conversation')
            ->assertSee('Record your first mood')
            ->assertSee('Your reflections are personal to you.');
    }

    public function test_dashboard_mood_trends_aggregate_30_days_and_average_daily_check_ins(): void
    {
        $user = User::factory()->create();
        $today = now()->startOfDay();

        MoodLog::factory()->for($user)->create([
            'mood' => 'good',
            'intensity' => 5,
            'recorded_at' => $today->copy()->addHours(9),
        ]);
        MoodLog::factory()->for($user)->create([
            'mood' => 'neutral',
            'intensity' => null,
            'recorded_at' => $today->copy()->addHours(10),
        ]);
        MoodLog::factory()->for($user)->create([
            'mood' => 'very_low',
            'intensity' => null,
            'recorded_at' => $today->copy()->subDay(),
        ]);
        $outsideRange = $today->copy()->subDays(30);
        MoodLog::factory()->for($user)->create([
            'mood' => 'very_good',
            'intensity' => 5,
            'recorded_at' => $outsideRange,
        ]);

        $response = $this->actingAs($user)->get(route('dashboard'))->assertOk();
        $html = $response->getContent();
        $this->assertMatchesRegularExpression('/data-mood-trends="([^"]+)"/', $html);
        preg_match('/data-mood-trends="([^"]+)"/', $html, $matches);
        $trends = json_decode(
            html_entity_decode($matches[1], ENT_QUOTES | ENT_HTML5),
            true,
            flags: JSON_THROW_ON_ERROR,
        );

        $this->assertCount(30, $trends);
        $this->assertSame($today->copy()->subDays(29)->toDateString(), $trends[0]['date']);
        $this->assertSame($today->toDateString(), $trends[29]['date']);
        $this->assertEquals(4.0, $trends[29]['score']);
        $this->assertSame('good', $trends[29]['mood']);
        $this->assertSame(2, $trends[29]['checkInCount']);
        $this->assertSame(1, $trends[28]['score']);
        $this->assertSame('very_low', $trends[28]['mood']);
        $this->assertSame(1, $trends[28]['checkInCount']);
        $this->assertNull($trends[0]['score']);
        $this->assertNull($trends[0]['mood']);
        $this->assertSame(0, $trends[0]['checkInCount']);
    }

    public function test_message_is_encrypted_at_rest_and_gemini_requires_explicit_consent(): void
    {
        $user = User::factory()->create();
        $conversation = Conversation::factory()->for($user)->create();
        Http::preventStrayRequests();

        $this->actingAs($user)
            ->post(route('messages.store', $conversation), ['content' => 'I feel worried today.'])
            ->assertRedirect(route('settings.privacy'));

        $this->assertDatabaseHas('messages', [
            'conversation_id' => $conversation->id,
            'role' => 'user',
        ]);
        $this->assertNotSame('I feel worried today.', DB::table('messages')->value('content'));
        $this->assertDatabaseHas('sentiment_logs', ['label' => 'negative']);
    }

    public function test_crisis_phrase_skips_gemini_and_only_creates_review_metadata_after_opt_in(): void
    {
        config(['services.gemini.api_key' => 'test-key']);
        $user = User::factory()->create([
            'gemini_data_sharing_consented_at' => now(),
            'crisis_review_consented_at' => now(),
        ]);
        $conversation = Conversation::factory()->for($user)->create();
        Http::preventStrayRequests();

        $this->actingAs($user)
            ->post(route('messages.store', $conversation), ['content' => 'I want to kill myself'])
            ->assertRedirect(route('conversations.show', $conversation));

        $this->assertDatabaseHas('crisis_review_events', ['user_id' => $user->id]);
        $this->assertDatabaseHas('messages', ['conversation_id' => $conversation->id, 'role' => 'assistant']);
        $this->assertStringContainsString(
            'cannot contact emergency services',
            $conversation->messages()->where('role', 'assistant')->firstOrFail()->content
        );
    }

    public function test_common_crisis_phrase_shows_resources_without_gemini_consent(): void
    {
        Http::preventStrayRequests();
        $user = User::factory()->create([
            'gemini_data_sharing_consented_at' => null,
            'crisis_review_consented_at' => null,
        ]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->post(route('messages.store', $conversation), ['content' => 'I want to die'])
            ->assertRedirect(route('conversations.show', $conversation));

        $assistantMessage = $conversation->messages()->where('role', 'assistant')->firstOrFail();
        $this->assertStringContainsString('local emergency number', $assistantMessage->content);
        $this->assertDatabaseMissing('crisis_review_events', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('ai_usage_logs', ['user_id' => $user->id]);
    }

    public function test_crisis_detector_matches_supported_english_and_tagalog_phrases(): void
    {
        $detector = app(CrisisDetectionService::class);

        foreach (['I want to die', 'I wish I were dead', 'Ayoko nang mabuhay', 'Gusto ko nang mamatay'] as $phrase) {
            $this->assertTrue($detector->mayIndicateImmediateRisk($phrase), "Expected crisis phrase to match: {$phrase}");
        }

        $this->assertFalse($detector->mayIndicateImmediateRisk('I feel calm and safe today.'));
    }

    public function test_non_crisis_message_is_sent_to_gemini_after_consent(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemini-3.8-flash',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => 'Thank you for sharing that.']]],
                ]],
            ]),
        ]);

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->post(route('messages.store', $conversation), ['content' => 'I feel calm today.'])
            ->assertRedirect(route('conversations.show', $conversation));

        Http::assertSent(fn ($request) => str_contains($request->url(), 'gemini-3.8-flash:generateContent')
            && $request->hasHeader('x-goog-api-key', 'test-key')
            && $request['contents'][0]['parts'][0]['text'] === 'I feel calm today.'
            && $request['generationConfig']['maxOutputTokens'] === 700
            && ! array_key_exists('temperature', $request['generationConfig']));
        $this->assertDatabaseHas('messages', ['conversation_id' => $conversation->id, 'role' => 'assistant']);
        $this->assertDatabaseHas('ai_usage_logs', ['user_id' => $user->id, 'status' => 'succeeded']);
    }

    public function test_json_chat_request_returns_the_gemini_reply(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => 'I am glad you shared that.']]],
                ]],
            ]),
        ]);

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), ['content' => 'I feel calm today.'])
            ->assertOk()
            ->assertExactJson([
                'success' => true,
                'reply' => 'I am glad you shared that.',
            ]);

        $this->assertSame(
            'I am glad you shared that.',
            $conversation->messages()->where('role', 'assistant')->firstOrFail()->content,
        );
    }

    public function test_chat_composer_can_enable_gemini_without_changing_other_privacy_choices(): void
    {
        $user = User::factory()->create([
            'context_memory_enabled' => true,
            'crisis_review_consented_at' => now(),
        ]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->get(route('conversations.show', $conversation))
            ->assertOk()
            ->assertSee('Enable Gemini AI Chat')
            ->assertSee('name="context_memory_enabled" value="1"', false)
            ->assertSee('name="crisis_review_consent" value="1"', false);

        $this->from(route('conversations.show', $conversation))
            ->put(route('settings.privacy.update'), [
                'gemini_consent' => '1',
                'context_memory_enabled' => '1',
                'crisis_review_consent' => '1',
            ])
            ->assertRedirect(route('conversations.show', $conversation));

        $this->assertNotNull($user->fresh()->gemini_data_sharing_consented_at);
        $this->assertTrue($user->fresh()->context_memory_enabled);
        $this->assertNotNull($user->fresh()->crisis_review_consented_at);
    }

    public function test_empty_chat_shows_companion_modes_and_starter_prompts(): void
    {
        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->get(route('conversations.show', $conversation))
            ->assertOk()
            ->assertSee('Supportive Listener')
            ->assertSee('Guided Reflection')
            ->assertSee('Calm & Grounding')
            ->assertSee('Talk through stress')
            ->assertSee('Reflect on today')
            ->assertSee('Try a grounding exercise');
    }

    public function test_quoted_api_key_and_deprecated_model_are_normalized(): void
    {
        config([
            'services.gemini.api_key' => " 'test-key' ",
            'services.gemini.model' => 'gemini-2.5-pro',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => 'I am here to listen.']]],
                ]],
            ]),
        ]);

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), ['content' => 'I feel worried today.'])
            ->assertOk()
            ->assertJsonPath('success', true);

        Http::assertSent(fn ($request): bool => str_contains(
            $request->url(),
            '/models/gemini-3.8-flash:generateContent',
        ) && $request->hasHeader('x-goog-api-key', 'test-key'));
    }

    public function test_unavailable_configured_model_falls_back_to_default_and_uses_selected_companion(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'custom-gemini-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::sequence()
                ->push(['error' => ['status' => 'NOT_FOUND']], 404)
                ->push([
                    'candidates' => [[
                        'content' => ['parts' => [['text' => 'Let us take this slowly.']]],
                    ]],
                ]),
        ]);

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), [
                'content' => 'I feel overwhelmed.',
                'companion_mode' => 'calm_grounding',
            ])
            ->assertOk()
            ->assertJsonPath('reply', 'Let us take this slowly.');

        Http::assertSentCount(2);
        Http::assertSent(fn ($request): bool => str_contains(
            $request->url(),
            '/models/gemini-3.8-flash:generateContent',
        ) && str_contains(
            $request['systemInstruction']['parts'][0]['text'],
            'Calm & Grounding Coach',
        ));
        $this->assertDatabaseHas('ai_usage_logs', [
            'user_id' => $user->id,
            'model' => 'gemini-3.8-flash',
            'status' => 'succeeded',
        ]);
    }

    public function test_gemini_retries_a_temporary_failure_and_returns_visible_text_parts(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::sequence()
                ->push(['error' => ['status' => 'UNAVAILABLE']], 503)
                ->push([
                    'candidates' => [[
                        'content' => ['parts' => [
                            ['text' => 'Internal reasoning that must not be shown.', 'thought' => true],
                            ['text' => 'Thanks for telling me. '],
                            ['text' => 'I am here to listen.'],
                        ]],
                    ]],
                ]),
        ]);

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), ['content' => 'I feel worried today.'])
            ->assertOk()
            ->assertExactJson([
                'success' => true,
                'reply' => 'Thanks for telling me. I am here to listen.',
            ]);

        Http::assertSentCount(2);
    }

    public function test_exhausted_gemini_rate_limit_saves_supportive_fallback_and_logs_safe_diagnostics(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'error' => [
                    'code' => 429,
                    'status' => 'RESOURCE_EXHAUSTED',
                ],
            ], 429),
        ]);
        Log::spy();

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->post(route('messages.store', $conversation), ['content' => 'Private test message'])
            ->assertRedirect(route('conversations.show', $conversation))
            ->assertSessionMissing('errors');

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $message, array $context): bool => $message === 'Gemini API request failed.'
                && $context['http_status'] === 429
                && $context['provider_status'] === 'RESOURCE_EXHAUSTED'
                && $context['model'] === 'test-model'
                && ! array_key_exists('api_key', $context)
                && ! array_key_exists('prompt', $context))
            ->once();

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $message, array $context): bool => $message === 'Gemini response failed.'
                && $context['exception'] === \App\Services\AI\GeminiChatException::class
                && $context['failure_code'] === 'quota_or_rate_limit'
                && is_string($context['diagnostic_id'] ?? null)
                && ! array_key_exists('exception_message', $context))
            ->once();

        $this->assertDatabaseHas('ai_usage_logs', ['user_id' => $user->id, 'status' => 'failed']);
        $this->assertStringContainsString(
            'trouble reaching the AI service',
            $conversation->messages()->where('role', 'assistant')->firstOrFail()->content,
        );
    }

    public function test_gemini_connection_failure_logs_sanitized_transport_details(): void
    {
        config([
            'services.gemini.api_key' => 'test-secret-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake(function () {
            throw new ConnectionException(
                'cURL error 6: Could not resolve host generativelanguage.googleapis.com?key=test-secret-key'
            );
        });
        Log::spy();

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $response = $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), ['content' => 'Private test message'])
            ->assertOk()
            ->assertJsonPath('success', true);
        $this->assertStringContainsString('trouble reaching the AI service', $response->json('reply'));

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $message, array $context): bool => $message === 'Gemini response failed.'
                && $context['failure_code'] === 'connection_failed'
                && $context['transport_exception'] === ConnectionException::class
                && str_contains($context['transport_error'], 'Could not resolve host')
                && ! str_contains($context['transport_error'], 'test-secret-key')
                && ! str_contains($context['transport_error'], 'Private test message'))
            ->once();
    }

    public function test_json_gemini_authentication_error_returns_supportive_fallback_and_logs_diagnostics(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'error' => [
                    'code' => 403,
                    'status' => 'PERMISSION_DENIED',
                ],
            ], 403),
        ]);
        Log::spy();

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), ['content' => 'I feel worried today.'])
            ->assertOk()
            ->assertJsonPath('success', true);
        $this->assertStringContainsString(
            'trouble reaching the AI service',
            $conversation->messages()->where('role', 'assistant')->firstOrFail()->content,
        );

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $message, array $context): bool => $message === 'Gemini API request failed.'
                && $context['http_status'] === 403
                && $context['provider_status'] === 'PERMISSION_DENIED'
                && is_string($context['diagnostic_id'] ?? null))
            ->once();

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $message, array $context): bool => $message === 'Gemini response failed.'
                && $context['failure_code'] === 'authentication_failed'
                && is_string($context['diagnostic_id'] ?? null))
            ->once();
        $this->assertDatabaseHas('ai_usage_logs', ['user_id' => $user->id, 'status' => 'failed']);
    }

    public function test_empty_model_configuration_defaults_to_current_gemini_model(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => '',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => 'I am here to listen.']]],
                ]],
            ]),
        ]);

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $response = $this->actingAs($user)
            ->postJson(route('messages.store', $conversation), ['content' => 'I feel worried today.'])
            ->assertOk()
            ->assertJsonPath('success', true);

        Http::assertSent(fn ($request): bool => str_contains($request->url(), '/models/gemini-3.8-flash:generateContent')
            && $request->hasHeader('x-goog-api-key', 'test-key'));
    }

    public function test_empty_gemini_response_logs_safe_candidate_metadata(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'finishReason' => 'SAFETY',
                ]],
                'promptFeedback' => [
                    'blockReason' => 'SAFETY',
                ],
            ]),
        ]);
        Log::spy();

        $user = User::factory()->create(['gemini_data_sharing_consented_at' => now()]);
        $conversation = Conversation::factory()->for($user)->create();

        $this->actingAs($user)
            ->post(route('messages.store', $conversation), ['content' => 'Private test message'])
            ->assertRedirect(route('conversations.show', $conversation))
            ->assertSessionMissing('errors');

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $message, array $context): bool => $message === 'Gemini API returned no text candidate.'
                && $context['model'] === 'test-model'
                && $context['finish_reason'] === 'SAFETY'
                && $context['block_reason'] === 'SAFETY'
                && ! array_key_exists('prompt', $context)
                && ! array_key_exists('response_text', $context))
            ->once();

        $this->assertDatabaseHas('ai_usage_logs', ['user_id' => $user->id, 'status' => 'failed']);
        $this->assertStringContainsString(
            'trouble reaching the AI service',
            $conversation->messages()->where('role', 'assistant')->firstOrFail()->content,
        );
    }

    public function test_context_memory_is_opt_in_and_only_uses_the_same_users_prior_history(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'test-model',
        ]);
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => 'I remember you mentioned that.']]],
                ]],
            ]),
        ]);

        $user = User::factory()->create([
            'gemini_data_sharing_consented_at' => now(),
            'context_memory_enabled' => true,
        ]);
        $otherUser = User::factory()->create();
        $currentConversation = Conversation::factory()->for($user)->create();
        $pastConversation = Conversation::factory()->for($user)->create();
        $privateConversation = Conversation::factory()->for($otherUser)->create();
        $pastConversation->messages()->create(['role' => 'user', 'content' => 'I am preparing for my exams.']);
        $privateConversation->messages()->create(['role' => 'user', 'content' => 'other user private message']);

        $this->actingAs($user)
            ->post(route('messages.store', $currentConversation), ['content' => 'Can we continue?'])
            ->assertRedirect(route('conversations.show', $currentConversation));

        Http::assertSent(function ($request): bool {
            $texts = collect($request['contents'])
                ->flatMap(fn ($content) => collect($content['parts'])->pluck('text'));

            return $texts->contains('[Earlier conversation context] I am preparing for my exams.')
                && ! $texts->contains('other user private message');
        });
    }

    public function test_only_admin_can_view_aggregate_metrics_and_review_queue_excludes_identity(): void
    {
        $user = User::factory()->create();
        CrisisReviewEvent::query()->create([
            'user_id' => $user->id,
            'detected_at' => now(),
            'expires_at' => now()->addDays(30),
        ]);

        $this->actingAs($user)->get(route('admin.analytics'))->assertForbidden();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->get(route('admin.analytics'))
            ->assertOk()
            ->assertSee('Aggregate usage metrics')
            ->assertDontSee($user->email);

        $this->actingAs($admin)
            ->get(route('admin.safety-reviews'))
            ->assertOk()
            ->assertSee('Case ')
            ->assertDontSee($user->email);
        $this->assertDatabaseHas('admin_audit_logs', [
            'admin_user_id' => $admin->id,
            'action' => 'view_safety_review_queue',
        ]);
    }

    public function test_expired_crisis_review_metadata_is_purged(): void
    {
        $event = CrisisReviewEvent::query()->create([
            'user_id' => User::factory()->create()->id,
            'detected_at' => now()->subDays(31),
            'expires_at' => now()->subDay(),
        ]);

        $this->artisan('mindcare:purge-expired-crisis-reviews')->assertSuccessful();

        $this->assertDatabaseMissing('crisis_review_events', ['id' => $event->id]);
    }

    public function test_user_can_delete_account_and_associated_records_after_password_confirmation(): void
    {
        $user = User::factory()->create(['password' => 'mindcare-password-123']);
        $conversation = Conversation::factory()->for($user)->create();
        Message::factory()->for($conversation)->create();
        MoodLog::factory()->for($user)->create();

        $this->actingAs($user)
            ->delete(route('settings.account.destroy'), ['password' => 'wrong-password'])
            ->assertSessionHasErrors('password');
        $this->assertDatabaseHas('users', ['id' => $user->id]);

        $this->delete(route('settings.account.destroy'), ['password' => 'mindcare-password-123'])
            ->assertRedirect(route('register'));

        $this->assertGuest();
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('conversations', ['id' => $conversation->id]);
    }
}
