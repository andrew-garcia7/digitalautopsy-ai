'use client';

import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react';

interface TimelineEvent {
  date: string;
  event: string;
  signals?: string[];
  severity: string;
  ignored?: boolean;
}

interface TimelineChartProps {
  data: TimelineEvent[];
}

export function TimelineChart({ data }: TimelineChartProps) {
  const getIcon = (severity: string, ignored?: boolean) => {
    if (ignored) return <XCircle className="h-5 w-5 text-destructive" />;
    if (severity === 'critical') return <AlertCircle className="h-5 w-5 text-red-500" />;
    if (severity === 'high') return <AlertCircle className="h-5 w-5 text-yellow-500" />;
    return <Clock className="h-5 w-5 text-muted-foreground" />;
  };

  const getSeverityColor = (severity: string) => {
    if (severity === 'critical') return 'border-red-500 bg-red-500/10';
    if (severity === 'high') return 'border-yellow-500 bg-yellow-500/10';
    if (severity === 'medium') return 'border-primary bg-primary/10';
    return 'border-muted-foreground bg-muted/10';
  };

  return (
    <div className="relative">
      <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-primary/20"></div>
      <div className="space-y-6">
        {data.map((event, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            className="relative flex items-start gap-4"
          >
            <div className="relative z-10 flex-shrink-0 w-16 h-16 rounded-full bg-background border-2 border-primary flex items-center justify-center">
              {getIcon(event.severity, event.ignored)}
            </div>
            <div className={`flex-1 p-4 rounded-lg border-2 ${getSeverityColor(event.severity)}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-muted-foreground">{event.date}</span>
                <span className="text-xs px-2 py-1 rounded bg-primary/20 text-primary">
                  {event.severity}
                </span>
              </div>
              <p className="font-medium mb-2">{event.event}</p>
              {event.signals && event.signals.length > 0 && (
                <div className="mt-3 pt-3 border-t border-primary/10">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Warning Signals:</p>
                  <ul className="space-y-1">
                    {event.signals.map((signal, i) => (
                      <li key={i} className="text-sm text-muted-foreground">• {signal}</li>
                    ))}
                  </ul>
                </div>
              )}
              {event.ignored && (
                <div className="mt-2 text-xs text-destructive font-medium">
                  ⚠️ Signals were ignored
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

