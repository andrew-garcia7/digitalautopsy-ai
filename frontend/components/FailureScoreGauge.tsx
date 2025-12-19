'use client';

import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';

interface FailureScoreGaugeProps {
  score: number;
}

export function FailureScoreGauge({ score }: FailureScoreGaugeProps) {
  const percentage = score;
  const circumference = 2 * Math.PI * 90;
  const offset = circumference - (percentage / 100) * circumference;

  const getColor = () => {
    if (score >= 70) return 'text-red-500';
    if (score >= 40) return 'text-yellow-500';
    return 'text-green-500';
  };

  const getStrokeColor = () => {
    if (score >= 70) return 'stroke-red-500';
    if (score >= 40) return 'stroke-yellow-500';
    return 'stroke-green-500';
  };

  return (
    <div className="flex items-center justify-center py-8">
      <div className="relative">
        <svg className="transform -rotate-90 w-64 h-64">
          <circle
            cx="128"
            cy="128"
            r="90"
            stroke="currentColor"
            strokeWidth="12"
            fill="none"
            className="text-primary/20"
          />
          <motion.circle
            cx="128"
            cy="128"
            r="90"
            stroke="currentColor"
            strokeWidth="12"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className={getStrokeColor()}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5, type: 'spring' }}
            className="text-center"
          >
            <div className={`text-6xl font-bold ${getColor()}`}>{score}</div>
            <div className="text-sm text-muted-foreground mt-2">Failure Score</div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

