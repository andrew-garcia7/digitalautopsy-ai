'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { motion } from 'framer-motion';

interface CategoryChartProps {
  data: {
    TECHNICAL?: any[];
    PROCESS?: any[];
    COMMUNICATION?: any[];
    MANAGEMENT?: any[];
    RESOURCE?: any[];
  };
}

const COLORS = {
  TECHNICAL: '#ef4444',
  PROCESS: '#f59e0b',
  COMMUNICATION: '#3b82f6',
  MANAGEMENT: '#8b5cf6',
  RESOURCE: '#10b981',
};

export function CategoryChart({ data }: CategoryChartProps) {
  const chartData = Object.entries(data).map(([category, issues]) => ({
    category: category.replace('_', ' '),
    count: Array.isArray(issues) ? issues.length : 0,
    color: COLORS[category as keyof typeof COLORS] || '#8884d8',
  }));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 215, 0, 0.1)" />
          <XAxis
            dataKey="category"
            stroke="rgba(255, 215, 0, 0.5)"
            tick={{ fill: 'rgba(255, 215, 0, 0.7)' }}
          />
          <YAxis
            stroke="rgba(255, 215, 0, 0.5)"
            tick={{ fill: 'rgba(255, 215, 0, 0.7)' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(0, 0, 0, 0.9)',
              border: '1px solid rgba(255, 215, 0, 0.3)',
              borderRadius: '8px',
            }}
            labelStyle={{ color: '#ffd700' }}
          />
          <Bar dataKey="count" radius={[8, 8, 0, 0]}>
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </motion.div>
  );
}

