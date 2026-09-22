import React from 'react';

export function AuroraCanvas() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {/* Top left cyan/blue light orb */}
      <div className="absolute -top-[15%] -left-[10%] w-[55vw] h-[55vw] max-w-[650px] max-h-[650px] rounded-full bg-gradient-to-br from-sky-400/25 via-blue-500/15 to-transparent blur-[90px] dark:from-sky-500/18 dark:via-blue-600/12 animate-pulse duration-[8000ms]" />

      {/* Center right indigo/violet light orb */}
      <div className="absolute top-[25%] -right-[12%] w-[50vw] h-[50vw] max-w-[600px] max-h-[600px] rounded-full bg-gradient-to-bl from-indigo-400/20 via-purple-500/15 to-transparent blur-[100px] dark:from-indigo-600/15 dark:via-purple-700/10" />

      {/* Bottom left rose/amber light orb */}
      <div className="absolute -bottom-[15%] left-[20%] w-[45vw] h-[45vw] max-w-[550px] max-h-[550px] rounded-full bg-gradient-to-tr from-pink-400/15 via-sky-400/15 to-transparent blur-[110px] dark:from-pink-600/10 dark:via-sky-800/10" />

      {/* Subtle grid mesh overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:24px_24px] opacity-60" />
    </div>
  );
}
