// components/dashboard/ClientPieChart.tsx
"use client";

import React from "react";

type SliceData = {
    name: string;
    value: number;
    color: string;
};

interface ClientPieChartProps {
    data: SliceData[];
    size?: number;
    innerRadius?: number;
    outerRadius?: number;
}

/**
 * Pure SVG donut chart – zero third-party deps, zero console warnings.
 * Replaces Recharts PieChart to avoid defaultProps / installHook.js noise.
 */
const ClientPieChart: React.FC<ClientPieChartProps> = ({
    data,
    size = 80,
    innerRadius = 15,
    outerRadius = 28,
}) => {
    const cx = size / 2;
    const cy = size / 2;

    // Filter out zero-value slices
    const nonZero = data.filter((d) => d.value > 0);
    const total = nonZero.reduce((sum, d) => sum + d.value, 0);

    if (total === 0) {
        // Empty state: draw a grey ring
        return (
            <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                className="transition-opacity duration-300"
            >
                <circle
                    cx={cx}
                    cy={cy}
                    r={(innerRadius + outerRadius) / 2}
                    fill="none"
                    stroke="#E5E7EB"
                    strokeWidth={outerRadius - innerRadius}
                />
            </svg>
        );
    }

    const midRadius = (innerRadius + outerRadius) / 2;
    const strokeWidth = outerRadius - innerRadius;
    const circumference = 2 * Math.PI * midRadius;

    // Build arcs using stroke-dasharray on circles
    let accumulated = 0;
    const arcs = nonZero.map((slice) => {
        const fraction = slice.value / total;
        const dashLen = fraction * circumference;
        const gapLen = circumference - dashLen;
        const offset = -(accumulated * circumference) + circumference * 0.25; // rotate -90° so it starts at top
        accumulated += fraction;

        return (
            <circle
                key={slice.name}
                cx={cx}
                cy={cy}
                r={midRadius}
                fill="none"
                stroke={slice.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLen} ${gapLen}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
                className="transition-all duration-500"
            />
        );
    });

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="transition-opacity duration-300 opacity-0 animate-[fadeIn_0.4s_ease-out_forwards]"
            style={{ animationDelay: "50ms" }}
        >
            <style>{`@keyframes fadeIn { to { opacity: 1; } }`}</style>
            {arcs}
        </svg>
    );
};

export default ClientPieChart;
