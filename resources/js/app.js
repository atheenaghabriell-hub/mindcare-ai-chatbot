import './script';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import React from 'react';
import { createRoot } from 'react-dom/client';

const moodTrendsChart = document.querySelector('#mood-trends-chart');

if (moodTrendsChart) {
    const moodTrends = JSON.parse(moodTrendsChart.dataset.moodTrends ?? '[]');
    import('./components/MoodTrendsChart.jsx').then(({ default: MoodTrendsChart }) => {
        createRoot(moodTrendsChart).render(
            React.createElement(MoodTrendsChart, { data: moodTrends }),
        );
    });
}
