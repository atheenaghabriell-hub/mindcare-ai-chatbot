<?php

namespace App\Services\AI;

use App\Models\Conversation;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class GeminiChatService
{
    private const DEFAULT_MODEL = 'gemini-3.8-flash';

    private const FALLBACK_REPLY = 'I’m having trouble reaching the AI service right now, but your message is saved. Take a gentle breath, or share what feels most important with someone you trust. You can try chatting again in a little while.';

    /**
     * @return array{reply: string, fallback: bool, model: string}
     */
    public function reply(
        Conversation $conversation,
        string $diagnosticId,
        string $companionMode = 'supportive_listener',
    ): array
    {
        $apiKey = config('services.gemini.api_key');
        $apiKey = is_string($apiKey) ? trim($apiKey, " \t\n\r\0\x0B\"'") : '';
        $model = $this->normalizeModel(config('services.gemini.model'));

        if ($apiKey === '') {
            return $this->fallback($model, 'missing_api_key', $diagnosticId);
        }

        $history = $conversation->messages()
            ->latest('id')
            ->limit(10)
            ->get()
            ->reverse()
            ->map(fn ($message) => [
                'role' => $message->role === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $message->content]],
            ])
            ->values()
            ->all();

        if ($conversation->user->context_memory_enabled) {
            $pastMessages = $conversation->user->conversations()
                ->whereKeyNot($conversation->getKey())
                ->with(['messages' => fn ($query) => $query->whereIn('role', ['user', 'assistant'])->latest('id')->limit(3)])
                ->latest('last_message_at')
                ->limit(2)
                ->get()
                ->flatMap(fn ($pastConversation) => $pastConversation->messages->reverse())
                ->map(fn ($message) => [
                    'role' => $message->role === 'assistant' ? 'model' : 'user',
                    'parts' => [['text' => '[Earlier conversation context] '.$message->content]],
                ]);

            $history = [...$pastMessages->all(), ...$history];
        }

        $generationConfig = $this->generationConfig($model);

        try {
            $response = $this->generateContent(
                $apiKey,
                $model,
                $history,
                $generationConfig,
                $this->systemInstruction($companionMode),
            );

            if ($response->status() === 404 && $model !== self::DEFAULT_MODEL) {
                Log::notice('Configured Gemini model was not found; retrying with the default model.', [
                    'model' => $model,
                    'fallback_model' => self::DEFAULT_MODEL,
                    'diagnostic_id' => $diagnosticId,
                ]);
                $model = self::DEFAULT_MODEL;
                $response = $this->generateContent(
                    $apiKey,
                    $model,
                    $history,
                    $this->generationConfig($model),
                    $this->systemInstruction($companionMode),
                );
            }

            if (! $response->successful()) {
                Log::warning('Gemini API request failed.', [
                    'http_status' => $response->status(),
                    'provider_code' => $response->json('error.code'),
                    'provider_status' => $response->json('error.status'),
                    'model' => $model,
                    'diagnostic_id' => $diagnosticId,
                ]);

                throw $this->exceptionForStatus($response->status());
            }

            $text = collect($response->json('candidates.0.content.parts', []))
                ->filter(fn ($part) => is_array($part)
                    && is_string($part['text'] ?? null)
                    && ($part['thought'] ?? false) !== true)
                ->pluck('text')
                ->implode('');

            if (! is_string($text) || trim($text) === '') {
                Log::warning('Gemini API returned no text candidate.', [
                    'model' => $model,
                    'finish_reason' => $response->json('candidates.0.finishReason'),
                    'block_reason' => $response->json('promptFeedback.blockReason'),
                    'diagnostic_id' => $diagnosticId,
                ]);

                throw new GeminiChatException(
                    'empty_response',
                    'Gemini returned no visible reply.',
                );
            }

            return ['reply' => trim($text), 'fallback' => false, 'model' => $model];
        } catch (GeminiChatException|ConnectionException $exception) {
            return $this->fallback($model, $exception instanceof GeminiChatException
                ? $exception->failureCode
                : 'connection_failed', $diagnosticId, $exception, $apiKey);
        }
    }

    /**
     * @param  array<int, array{role: string, parts: array<int, array{text: string}>}>  $history
     * @param  array<string, int|float>  $generationConfig
     */
    private function normalizeModel(mixed $configuredModel): string
    {
        $model = is_string($configuredModel)
            ? trim($configuredModel, " \t\n\r\0\x0B\"'")
            : '';

        if ($model === '' || preg_match('/^gemini-(?:1\.5|2\.0|2\.5)-/i', $model) === 1) {
            return self::DEFAULT_MODEL;
        }

        return $model;
    }

    /**
     * @return array<string, int|float>
     */
    private function generationConfig(string $model): array
    {
        $config = ['maxOutputTokens' => 700];
        if ($model !== self::DEFAULT_MODEL) {
            $config['temperature'] = 0.4;
        }

        return $config;
    }

    private function systemInstruction(string $companionMode): string
    {
        $roleInstruction = match ($companionMode) {
            'guided_reflection' => 'Act as a Guided Reflection Partner: gently explore thoughts and feelings with open-ended, non-judgmental questions.',
            'calm_grounding' => 'Act as a Calm & Grounding Coach: offer gentle grounding exercises, paced breathing, and practical calming steps.',
            default => 'Act as a Supportive Listener: listen attentively, validate feelings, and help identify small, manageable next steps.',
        };

        return 'You are MindCare, an educational wellbeing assistant, not a clinician. Do not diagnose, prescribe, or claim to provide therapy. Encourage professional support when appropriate. If the user may be in immediate danger, tell them to contact local emergency services and someone they trust. '
            .$roleInstruction;
    }

    /**
     * @param  array<int, array{role: string, parts: array<int, array{text: string}>}>  $history
     * @param  array<string, int|float>  $generationConfig
     */
    private function generateContent(
        string $apiKey,
        string $model,
        array $history,
        array $generationConfig,
        string $systemInstruction,
    ): Response {
        for ($attempt = 1; $attempt <= 2; $attempt++) {
            try {
                $response = Http::timeout(30)
                    ->acceptJson()
                    ->withHeaders(['x-goog-api-key' => $apiKey])
                    ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                        'systemInstruction' => ['parts' => [['text' => $systemInstruction]]],
                        'contents' => $history,
                        'generationConfig' => $generationConfig,
                    ]);
            } catch (ConnectionException $exception) {
                if ($attempt === 2) {
                    throw new GeminiChatException('connection_failed', 'Gemini connection failed.', $exception);
                }

                usleep(250_000);
                continue;
            }

            $retryableStatus = in_array($response->status(), [429, 503], true);

            if (! $retryableStatus || $attempt === 2) {
                return $response;
            }

            usleep(250_000);
        }

        throw new GeminiChatException(
            'missing_response',
            'Gemini did not return a response.',
        );
    }

    /**
     * @return array{reply: string, fallback: bool, model: string}
     */
    private function fallback(
        string $model,
        string $failureCode,
        string $diagnosticId,
        ?Throwable $exception = null,
        ?string $apiKey = null,
    ): array {
        $context = [
            'model' => $model,
            'failure_code' => $failureCode,
            'exception' => $exception !== null ? $exception::class : null,
            'diagnostic_id' => $diagnosticId,
        ];

        $transportException = $exception?->getPrevious();
        if ($transportException instanceof ConnectionException) {
            $transportError = $transportException->getMessage();
            if ($apiKey !== null && $apiKey !== '') {
                $transportError = str_replace($apiKey, '[redacted]', $transportError);
            }
            $context['transport_exception'] = $transportException::class;
            $context['transport_error'] = preg_replace(
                '/([?&]key=)[^&\s]+/i',
                '$1[redacted]',
                $transportError,
            ) ?? 'Transport error details could not be sanitized.';
        }

        Log::warning('Gemini response failed.', $context);

        return ['reply' => self::FALLBACK_REPLY, 'fallback' => true, 'model' => $model];
    }

    private function exceptionForStatus(int $status): GeminiChatException
    {
        [$failureCode, $message] = match ($status) {
            400 => [
                'invalid_request',
                'Gemini rejected the request. The administrator should check the configured model and request settings.',
            ],
            401, 403 => [
                'authentication_failed',
                'Gemini rejected the server credentials or API access. The administrator should verify the API key and Google project permissions.',
            ],
            404 => [
                'model_not_found',
                'The configured Gemini model was not found or is unavailable to this API key. The administrator should verify GEMINI_MODEL.',
            ],
            408 => [
                'provider_timeout',
                'Gemini timed out. Please try again shortly.',
            ],
            429 => [
                'quota_or_rate_limit',
                'Gemini rate limit or quota was reached. Please wait and try again; the administrator should check Google AI quota and billing.',
            ],
            default => $status >= 500
                ? [
                    'provider_unavailable',
                    'Gemini is temporarily unavailable. Please try again shortly.',
                ]
                : [
                    'provider_rejected_request',
                    "Gemini rejected the request (HTTP {$status}). Contact the administrator.",
                ],
        };

        return new GeminiChatException($failureCode, $message);
    }
}
