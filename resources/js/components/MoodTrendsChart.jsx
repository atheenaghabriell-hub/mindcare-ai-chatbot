import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

const moodColors = {
    very_low: '#c56a72',
    low: '#d69a62',
    neutral: '#8b9a91',
    good: '#62a88a',
    very_good: '#38866a',
};

function formatMood(mood) {
    return mood?.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? 'No check-in';
}

function MoodDot({ cx, cy, payload }) {
    if (payload?.score == null) {
        return null;
    }

    return (
        <circle
            cx={cx}
            cy={cy}
            r={4}
            fill={moodColors[payload.mood] ?? '#438f72'}
            stroke="#fff"
            strokeWidth={2}
        />
    );
}

function MoodTooltip({ active, payload }) {
    if (!active || !payload?.length) {
        return null;
    }

    const trend = payload[0]?.payload;
    if (!trend) {
        return null;
    }

    return (
        <div className="mood-chart-tooltip">
            <strong>{trend.fullDate}</strong>
            {trend.score == null ? (
                <p className="mb-0">No mood check-in</p>
            ) : (
                <>
                    <p className="mb-0">{formatMood(trend.mood)} · {trend.score.toFixed(2)} / 5</p>
                    <p className="mb-0 small">{trend.checkInCount} {trend.checkInCount === 1 ? 'check-in' : 'check-ins'}</p>
                </>
            )}
        </div>
    );
}

export default function MoodTrendsChart({ data }) {
    if (!data.some((day) => day.score !== null)) {
        return (
            <div className="d-flex h-100 flex-column justify-content-center align-items-center text-center py-4">
                <span className="dashboard-stat-icon mb-3" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M3 17 9 11l4 4 8-9" />
                        <path d="M15 6h6v6" />
                    </svg>
                </span>
                <p className="text-secondary mb-3">No mood check-ins in the last 30 days.</p>
                <a className="btn btn-outline-success btn-sm" href="#mood-checkin">Record a mood check-in</a>
            </div>
        );
    }

    return (
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                <defs>
                    <linearGradient id="moodTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#438f72" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#438f72" stopOpacity={0.03} />
                    </linearGradient>
                </defs>
                <CartesianGrid stroke="#e7ece9" strokeDasharray="3 3" vertical={false} />
                <XAxis
                    dataKey="label"
                    tick={{ fill: '#65766e', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd8d0' }}
                    interval={4}
                    minTickGap={12}
                />
                <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tick={{ fill: '#65766e', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={28}
                />
                <Tooltip content={<MoodTooltip />} />
                <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#438f72"
                    strokeWidth={2.5}
                    fill="url(#moodTrendFill)"
                    connectNulls={false}
                    activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }}
                    dot={<MoodDot />}
                    isAnimationActive={false}
                />
            </AreaChart>
        </ResponsiveContainer>
    );
}
