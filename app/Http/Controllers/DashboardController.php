<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Auth;
use Illuminate\View\View;

class DashboardController extends Controller
{
    public function __invoke(): View
    {
        $user = Auth::user();
        $moods = $user->moodLogs()
            ->latest('recorded_at')
            ->limit(7)
            ->get()
            ->reverse()
            ->values();
        $mostCommonMood = $moods
            ->countBy('mood')
            ->sortDesc()
            ->keys()
            ->first();
        $moodLabels = [
            'very_low' => 'very low',
            'low' => 'low',
            'neutral' => 'neutral',
            'good' => 'good',
            'very_good' => 'very good',
        ];
        $moodScores = [
            'very_low' => 1,
            'low' => 2,
            'neutral' => 3,
            'good' => 4,
            'very_good' => 5,
        ];
        $today = now()->startOfDay();
        $trendStart = $today->copy()->subDays(29);
        $dailyMoods = $user->moodLogs()
            ->whereBetween('recorded_at', [$trendStart, now()])
            ->orderBy('recorded_at')
            ->get(['mood', 'intensity', 'recorded_at'])
            ->groupBy(fn ($mood) => $mood->recorded_at->toDateString());
        $moodTrends30Days = collect(range(0, 29))
            ->map(function (int $offset) use ($trendStart, $dailyMoods, $moodScores): array {
                $date = $trendStart->copy()->addDays($offset);
                $fullDate = $date->toDateString();
                $checkIns = $dailyMoods->get($fullDate, collect());
                $scores = $checkIns
                    ->map(fn ($checkIn) => $checkIn->intensity ?? $moodScores[$checkIn->mood] ?? 3);
                $score = $scores->isNotEmpty() ? round($scores->average(), 2) : null;
                $mood = $score === null
                    ? null
                    : match (true) {
                        $score < 1.5 => 'very_low',
                        $score < 2.5 => 'low',
                        $score < 3.5 => 'neutral',
                        $score < 4.5 => 'good',
                        default => 'very_good',
                    };

                return [
                    'date' => $fullDate,
                    'label' => $date->format('M j'),
                    'fullDate' => $date->format('l, F j, Y'),
                    'score' => $score,
                    'mood' => $mood,
                    'checkInCount' => $checkIns->count(),
                ];
            })
            ->all();

        return view('dashboard.index', [
            'conversations' => $user->conversations()
                ->withCount('messages')
                ->latest('last_message_at')
                ->limit(5)
                ->get(),
            'moods' => $moods,
            'moodTrends30Days' => $moodTrends30Days,
            'conversationCount' => $user->conversations()->count(),
            'moodCount' => $user->moodLogs()->count(),
            'reflectionInsight' => $mostCommonMood
                ? 'The mood you selected most often in your recent check-ins is '.$moodLabels[$mostCommonMood].'. Continue using daily reflections to monitor your emotional well-being.'
                : 'Your reflections are personal to you. Record a mood check-in when you feel ready to begin noticing patterns over time.',
        ]);
    }
}
