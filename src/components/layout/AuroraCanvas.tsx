import React from 'react';

export function AuroraCanvas() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 transition-colors duration-700" aria-hidden="true">
      {/* Primary aurora orb */}
      <div
        className="absolute -top-[15%] -left-[10%] w-[55vw] h-[55vw] max-w-[650px] max-h-[650px] rounded-full blur-[90px] animate-pulse duration-[8000ms] transition-all duration-700"
        style={{
          background: 'radial-gradient(circle, var(--aurora-1, rgba(14,165,233,0.2)) 0%, transparent 70%)',
        }}
      />

      {/* Secondary aurora orb */}
      <div
        className="absolute top-[25%] -right-[12%] w-[50vw] h-[50vw] max-w-[600px] max-h-[600px] rounded-full blur-[100px] transition-all duration-700"
        style={{
          background: 'radial-gradient(circle, var(--aurora-2, rgba(99,102,241,0.18)) 0%, transparent 70%)',
        }}
      />

      {/* Tertiary aurora orb */}
      <div
        className="absolute -bottom-[15%] left-[20%] w-[45vw] h-[45vw] max-w-[550px] max-h-[550px] rounded-full blur-[110px] transition-all duration-700"
        style={{
          background: 'radial-gradient(circle, var(--aurora-3, rgba(236,72,153,0.14)) 0%, transparent 70%)',
        }}
      />

      {/* Subtle grid mesh overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:24px_24px] opacity-60" />
    </div>
  );
}
